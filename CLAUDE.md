# Agent instructions for the K8s Sentinel documentation site

## Documentation must follow the `writing-documentation` skill (Diátaxis)

All documentation written or changed in this repository must follow the project skill at `.claude/skills/writing-documentation/`. This covers every page under `docs/` and its `i18n/en` mirror, and `README.md`. Frozen snapshots under `versioned_docs/` are covered by the section on existing pages below.

Load the skill before you write, edit, restructure or review documentation. It applies the Diátaxis framework, which separates four document types:

- Tutorial: a lesson for a reader who is learning.
- How-to guide: directions for a reader who has a task to complete.
- Reference: a neutral description of the product, consulted while working.
- Explanation: background and reasons, read to understand.

Each page serves one type. Material that belongs to another type goes on its own page and is linked.

## Relationship to the `technical-documentation` skill

The repository also carries `.claude/skills/technical-documentation/`.

- `writing-documentation` decides the document type and the structure of a page and of the documentation tree.
- `technical-documentation` may still be used for writing style (wording, formatting, review checklist) where it does not conflict with `writing-documentation`.
- Where the two conflict, `writing-documentation` wins.

## The standing rule of this repository wins over the skill

Where `writing-documentation` and the standing rule of this repository disagree, the standing rule wins.

The standing rule: each setting is documented one standard way, with no alternatives and no recommendations or opinions. This also applies to how-to guides and explanation pages, where the skill would otherwise allow alternatives and opinions.

## Existing pages are not reorganised in bulk

A page is brought in line with Diátaxis (one type per page, the rest split out and linked, titles) only when that page is being updated for another reason. Do this in the current docs (`docs/`) and in the `i18n/en` mirror of the same page.

Frozen snapshots under `versioned_docs/` are left as they are.

## Skill provenance

`writing-documentation` is third-party content, copied unmodified.

| | |
| --- | --- |
| Source | <https://github.com/joshuadavidthomas/agent-skills>, directory `writing-documentation/` |
| Commit | `889671c291e627b62abadb16f585675386dcefd0` |
| Licence | MIT, see `.claude/skills/writing-documentation/LICENSE` (copied from the upstream repository root) |

The pinned commit of every project skill is recorded in `skills-lock.json`. The Diátaxis reference files in the skill derive from <https://diataxis.fr/> by Daniele Procida (CC BY-SA 4.0); the attribution is in the skill's `README.md`.

The skill mentions the sibling upstream skills `writing`, `writing-for-humans` and `writing-for-agents`. They are not installed in this repository, so ignore those pointers.
