// Runs the open design model on the user's own GPU. It only ever receives the
// wish and design settings from the main thread, never CV text or photos.
import {
  AutoModelForCausalLM,
  AutoTokenizer,
  Tensor,
  env,
} from "../vendor/transformers/transformers.min.js";

const ORT_BASE = new URL("../vendor/transformers/", import.meta.url).href;

env.allowLocalModels = false;
env.useBrowserCache = true;
env.useWasmCache = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = {
  mjs: `${ORT_BASE}ort-wasm-simd-threaded.asyncify.mjs`,
  wasm: `${ORT_BASE}ort-wasm-simd-threaded.asyncify.wasm`,
};

// GitHub Pages cannot send CSP headers for workers, so requests are limited here.
const nativeFetch = self.fetch.bind(self);
const guardedFetch = (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url || input, self.location.href);
  if (url.origin !== self.location.origin && url.hostname !== "huggingface.co") {
    return Promise.reject(new Error(`Blocked request to ${url.hostname}`));
  }
  return nativeFetch(input, { ...init, credentials: "omit", referrerPolicy: "no-referrer" });
};
env.fetch = guardedFetch;
self.fetch = guardedFetch;

let tokenizer = null;
let model = null;

async function load({ modelId, revision, dtype }) {
  const loadedByFile = new Map();
  let lastSent = 0;
  const progress_callback = (p) => {
    if (p.status !== "progress" || !p.file) return;
    loadedByFile.set(p.file, p.loaded || 0);
    const now = performance.now();
    if (now - lastSent < 100 && p.loaded !== p.total) return;
    lastSent = now;
    let loaded = 0;
    for (const n of loadedByFile.values()) loaded += n;
    self.postMessage({ type: "progress", loaded });
  };
  tokenizer = await AutoTokenizer.from_pretrained(modelId, { revision, progress_callback });
  model = await AutoModelForCausalLM.from_pretrained(modelId, {
    revision,
    dtype,
    device: "webgpu",
    progress_callback,
  });
  // One step compiles the GPU shaders, so the first real wish is not slow.
  self.postMessage({ type: "warming" });
  const warm = await step(encode("Hello"), null);
  release(warm.past);
}

const encode = (text) => tokenizer.encode(text, { add_special_tokens: false });

function release(past) {
  for (const tensor of Object.values(past || {})) {
    if (tensor.location === "gpu-buffer") tensor.dispose();
  }
}

/** Feeds tokens to the model. Returns the scores for the next token and the new memory. */
async function step(ids, past, pastLength = 0) {
  const ones = new BigInt64Array(pastLength + ids.length).fill(1n);
  const output = await model.forward({
    input_ids: new Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
    attention_mask: new Tensor("int64", ones, [1, ones.length]),
    num_logits_to_keep: new Tensor("int64", [1n], []),
    past_key_values: past,
  });
  const memory = {};
  for (const [name, tensor] of Object.entries(output)) {
    if (name.startsWith("present")) memory[name.replace(/^present(?=\.)/, "past_key_values").replace(/^present_/, "past_")] = tensor;
  }
  const { data, dims } = output.logits;
  const scores = data.slice(data.length - dims.at(-1));
  if (output.logits.location === "gpu-buffer") output.logits.dispose();
  return { scores, past: memory };
}

// The instructions are the same for every wish, so their memory is kept and reused.
const instructionMemory = new Map();

async function readPrompt(messages) {
  const text = tokenizer.apply_chat_template(messages, {
    tokenize: false,
    add_generation_prompt: true,
    enable_thinking: false,
  });
  const split = text.lastIndexOf(messages.at(-1).content);
  const instructions = text.slice(0, split);
  const request = text.slice(split);
  let start = instructionMemory.get(instructions);
  if (!start) {
    const ids = encode(instructions);
    start = { length: ids.length, past: (await step(ids, null)).past };
    instructionMemory.set(instructions, start);
  }
  const ids = encode(request);
  const { scores, past } = await step(ids, start.past, start.length);
  return { scores, past, length: start.length + ids.length };
}

/** Picks one of the allowed tokens. Temperature 0 always takes the best one. */
function pick(scores, allowed, temperature) {
  let best = allowed[0];
  let bestScore = -Infinity;
  for (const id of allowed) {
    const noise = temperature > 0 ? -Math.log(-Math.log(Math.random())) * temperature : 0;
    const score = Number(scores[id]) + noise;
    if (score > bestScore) [best, bestScore] = [id, score];
  }
  return best;
}

/** The best token, or with a temperature one of the 20 best. */
function bestToken(scores, temperature) {
  const top = [];
  for (let id = 0; id < scores.length; id++) {
    if (top.length === 20 && scores[id] <= scores[top[19]]) continue;
    top.push(id);
    top.sort((a, b) => scores[b] - scores[a]);
    top.length = Math.min(top.length, 20);
  }
  return pick(scores, top, temperature);
}

/**
 * Writes one JSON object. Fixed text is given to the model, and for each field it
 * can only choose between the allowed values. Only "reason" is free, short text.
 * With reasonLast the model explains its choice afterwards, not before.
 * maxChanges 0 writes every field, otherwise the model picks which fields to change.
 */
async function writeJson({ messages, fields, maxChanges, reasonLast, temperature }) {
  let state = await readPrompt(messages);
  let waiting = []; // tokens that are decided but not yet read by the model
  let json = "";

  const read = async () => {
    if (waiting.length === 0) return;
    const { scores, past } = await step(waiting, state.past, state.length);
    release(state.past);
    state = { scores, past, length: state.length + waiting.length };
    waiting = [];
  };
  const write = (text) => {
    json += text;
    waiting.push(...encode(text));
  };
  const choose = async (options) => {
    let left = options.map((text) => ({ text, ids: encode(text) }));
    for (let i = 0; left.length > 1; i++) {
      const next = [...new Set(left.map((o) => o.ids[i]))];
      let id = next[0];
      if (next.length > 1) {
        await read();
        id = pick(state.scores, next, temperature);
      }
      waiting.push(id);
      left = left.filter((o) => o.ids[i] === id);
      if (left.length === 1) waiting.push(...left[0].ids.slice(i + 1));
    }
    if (options.length === 1) waiting.push(...left[0].ids);
    json += left[0].text;
    return left[0].text;
  };

  const writeReason = async () => {
    write('"reason":"');
    let reason = "";
    for (let i = 0; i < 28; i++) {
      await read();
      const id = bestToken(state.scores, temperature * 0.8);
      const text = tokenizer.decode([id]);
      const end = text.search(/["\\\n{}<]/);
      if (end !== -1) {
        reason += text.slice(0, end);
        break;
      }
      reason += text;
      waiting.push(id);
      if (/[.!?]$/.test(reason)) break;
    }
    json += reason;
    write('"');
  };

  write("{");
  if (!reasonLast) await writeReason();

  const left = new Map(Object.entries(fields));
  const lead = (name) => `${json === "{" ? "" : ","}"${name}":${typeof left.get(name)[0] === "string" ? '"' : ""}`;
  let written = 0;
  while (left.size > 0 && (maxChanges === 0 || written < maxChanges)) {
    let name = left.keys().next().value;
    if (maxChanges > 0) {
      const names = [...left.keys()];
      const starts = names.map(lead);
      if (written > 0) starts.push("}");
      const start = await choose(starts);
      if (start === "}") {
        json = json.slice(0, -1);
        break;
      }
      name = names[starts.indexOf(start)];
    } else {
      write(lead(name));
    }
    await choose(left.get(name).map((v) => (typeof v === "string" ? `${v}"` : String(v))));
    left.delete(name);
    written++;
  }
  if (reasonLast) {
    write(",");
    await writeReason();
  }
  release(state.past);
  return { text: `${json}}` };
}

self.onmessage = async ({ data }) => {
  const { id, type, payload } = data || {};
  try {
    let result = null;
    if (type === "load") await load(payload);
    else if (type === "write") result = await writeJson(payload);
    else throw new Error(`Unknown message: ${type}`);
    self.postMessage({ type: "result", id, result });
  } catch (err) {
    self.postMessage({ type: "error", id, error: err instanceof Error ? err.message : String(err) });
  }
};
