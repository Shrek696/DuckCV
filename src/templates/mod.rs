pub const COMMON_TYP: &str = include_str!("common.typ");

const T01_STOCKHOLM: &str = include_str!("t01_stockholm.typ");
const T02_ZURICH: &str = include_str!("t02_zurich.typ");
const T03_OXFORD: &str = include_str!("t03_oxford.typ");
const T04_BERLIN: &str = include_str!("t04_berlin.typ");
const T05_COPENHAGEN: &str = include_str!("t05_copenhagen.typ");
const T06_HELSINKI: &str = include_str!("t06_helsinki.typ");
const T07_OSLO: &str = include_str!("t07_oslo.typ");
const T08_AMSTERDAM: &str = include_str!("t08_amsterdam.typ");
const T09_VIENNA: &str = include_str!("t09_vienna.typ");
const T10_TOKYO: &str = include_str!("t10_tokyo.typ");
const T11_MONTREAL: &str = include_str!("t11_montreal.typ");
const T12_LISBON: &str = include_str!("t12_lisbon.typ");

pub fn template_source(id: &str) -> &'static str {
    match id {
        "stockholm" => T01_STOCKHOLM,
        "zurich" => T02_ZURICH,
        "oxford" => T03_OXFORD,
        "berlin" => T04_BERLIN,
        "copenhagen" => T05_COPENHAGEN,
        "helsinki" => T06_HELSINKI,
        "oslo" => T07_OSLO,
        "amsterdam" => T08_AMSTERDAM,
        "vienna" => T09_VIENNA,
        "tokyo" => T10_TOKYO,
        "montreal" => T11_MONTREAL,
        "lisbon" => T12_LISBON,
        _ => T01_STOCKHOLM,
    }
}
