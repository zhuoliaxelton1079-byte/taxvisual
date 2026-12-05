#!/usr/bin/env python3
"""Build the Rule Flowchart pages with Archify, straight into the tools that frame them.

    python flowcharts/build.py                 # every chart folder
    python flowcharts/build.py M4-C4-04-PF     # one or more folders by ID

Each folder flowcharts/<ID>/ holds one or more charts, each as:
    <name>.workflow.json          Archify workflow diagram: nodes, edges, click-open explanations
    <name>.story.json             Archify story brief: the step-by-step playback text
    <name>.<variant>.story.json   optional extra story over the same chart, e.g. a worked example
A chart's ID comes from its meta.output, flowcharts/_build/<ID>.native.html: the folder ID for the
main chart, or the folder ID plus a suffix (e.g. M4-C4-04-PF-forms) for a second chart.

flowcharts/tools.json maps each folder ID to its tool slug. Pages are written to
tools/<slug>/flowchart/<page>.html, where <page> is the chart suffix ("rule" for the main
chart) plus "-<variant>" for an extra story, except that the main chart's variants drop the
"rule-" prefix:
    main chart, main story       -> rule.html
    main chart, example story    -> example.html
    -forms chart, main story     -> forms.html

Two Archify steps per chart:
    finalize   validate + render + strict check + real-browser check  -> flowcharts/_build/<ID>.native.html
    story      attach each playback brief                              -> the tool pages above
Archify attaches one story per page, so each extra story gets its own page.

Archify is not vendored here. It is found at $ARCHIFY_CLI, or else at the sibling Pressbook
workspace's .claude/skills/archify/bin/archify.mjs. Its update check is switched off, so it
makes no network calls, and each page loads nothing from the network.

Content rules: no dollar figure in a node label, sublabel, tag or edge label (amounts go only
in the click-open explanation or story side text); student prose is plain human voice.
"""
import json, os, pathlib, re, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = HERE / "_build"
TOOLS = json.loads((HERE / "tools.json").read_text(encoding="utf-8"))
ARCHIFY = pathlib.Path(os.environ.get("ARCHIFY_CLI") or
                       ROOT.parent / "Pressbook" / ".claude" / "skills" / "archify" / "bin" / "archify.mjs")
ENV = {**os.environ, "ARCHIFY_UPDATE_CHECK_DISABLED": "1", "ARCHIFY_UPDATE_NOTICE_DISABLED": "1"}
DOLLAR = re.compile(r"\$\s?\d")


def rel(p: pathlib.Path) -> str:
    return p.relative_to(ROOT).as_posix()


def run(*args):
    r = subprocess.run(["node", str(ARCHIFY), *args], cwd=ROOT, env=ENV,
                       capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit(f"archify {' '.join(args[:2])} failed:\n{r.stdout[-3000:]}\n{r.stderr[-2000:]}")
    return r.stdout


def check_dollars(spec, name):
    bad = [f"{n['id']}: {n.get('label')} / {n.get('sublabel', '')}" for n in spec["nodes"]
           if DOLLAR.search(n.get("label", "") + n.get("sublabel", "") + n.get("tag", ""))]
    bad += [f"edge {e.get('id')}: {e['label']}" for e in spec["edges"] if DOLLAR.search(e.get("label", ""))]
    if bad:
        sys.exit(f"{name}: dollar figure inside the drawn chart:\n  " + "\n  ".join(bad))


def build(folder: pathlib.Path):
    if folder.name not in TOOLS:
        sys.exit(f"{folder.name}: not in flowcharts/tools.json")
    workflows = sorted(folder.glob("*.workflow.json"))
    if not workflows:
        sys.exit(f"{folder.name}: no *.workflow.json")
    for wf in workflows:
        build_workflow(folder.name, wf)


def page_name(folder_id: str, chart_id: str, variant: str) -> str:
    suffix = chart_id[len(folder_id) + 1:]
    if not suffix:
        return f"{variant}.html" if variant else "rule.html"
    return f"{suffix}-{variant}.html" if variant else f"{suffix}.html"


def build_workflow(folder_id: str, wf: pathlib.Path):
    folder, base = wf.parent, wf.name[: -len(".workflow.json")]
    if not (folder / f"{base}.story.json").exists():
        sys.exit(f"{folder_id}: missing {base}.story.json")
    stories = [folder / f"{base}.story.json", *sorted(folder.glob(f"{base}.*.story.json"))]
    spec = json.loads(wf.read_text(encoding="utf-8"))
    check_dollars(spec, wf.name)

    BUILD.mkdir(exist_ok=True)
    out = pathlib.PurePosixPath(spec["meta"].get("output", ""))
    chart_id = out.name[: -len(".native.html")] if out.name.endswith(".native.html") else ""
    native = BUILD / f"{chart_id}.native.html"
    if not (chart_id == folder_id or chart_id.startswith(folder_id + "-")) or str(out) != rel(native):
        sys.exit(f"{wf.name}: meta.output must be {rel(BUILD)}/{folder_id}[-<suffix>].native.html")
    # Archify will not overwrite another run's browser evidence; _build/ is all generated.
    for old in BUILD.glob(f"{chart_id.lower()}.native.*.json"):
        old.unlink()

    receipt = json.loads(run("finalize", "workflow", rel(wf), rel(native), "--quality",
                             spec["meta"].get("quality_profile", "showcase"), "--json"))
    print(f"{chart_id}: finalize {receipt['status']} {receipt['gates']}")
    dest = ROOT / "tools" / TOOLS[folder_id] / "flowchart"
    dest.mkdir(parents=True, exist_ok=True)
    for story in stories:
        variant = story.name[len(base): -len(".story.json")].strip(".")
        final = dest / page_name(folder_id, chart_id, variant)
        final.unlink(missing_ok=True)  # generated; an older page blocks story attach
        attach = json.loads(run("story", "attach", rel(native), rel(story), rel(final), "--json"))
        print(f"{chart_id}: story attach {'ok' if attach.get('ok') else attach} -> {rel(final)}")
        full_width(final)


# Archify caps the reading column at 1440px. These pages fill their frame, so lift the cap
# and trim the page margin. The style id is kept as is so rebuilt pages match earlier ones.
FULL_WIDTH_CSS = """<style id="pressbook-full-width">
  :root { --archify-reader-width: none; }
  body { --archify-page-top: 0.75rem; padding: 0.75rem 1rem 1rem !important; }
  .container { max-width: none !important; }
  html:not([data-present="true"]) .diagram-container > svg {
    width: 100% !important; max-width: none !important; height: auto !important;
  }
  /* Node tags carry the IRC cite for quick reference: keep them visible at reading zoom. */
  .diagram-container[data-detail-level="read"] svg [data-detail="fine"] { opacity: 1 !important; }
</style>
"""


def full_width(page: pathlib.Path):
    html = page.read_text(encoding="utf-8")
    if 'id="pressbook-full-width"' not in html:
        html = html.replace("</head>", FULL_WIDTH_CSS + "</head>", 1)
        page.write_text(html, encoding="utf-8", newline="")


def main(argv):
    if not ARCHIFY.exists():
        sys.exit(f"Archify not found at {ARCHIFY}; set ARCHIFY_CLI")
    folders = [HERE / a for a in argv] if argv else \
        sorted(p for p in HERE.iterdir() if p.is_dir() and not p.name.startswith("_"))
    for f in folders:
        build(f)


if __name__ == "__main__":
    main(sys.argv[1:])
