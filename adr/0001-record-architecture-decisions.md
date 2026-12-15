# 1. Record architecture decisions

Date: 2026-12-15

## Status

Accepted

## Context

We made the first architectural choices for Misword in conversation. They were recorded only in `CLAUDE.md`, which is a working summary for the coding assistant. Anyone who reads the repository later, including us, needs to see what we decided, why we decided it and what we rejected.

## Decision

We record each architectural decision as an Architecture Decision Record (ADR) in `adr/`, using Michael Nygard's format: Title, Date, Status, Context, Decision, Consequences.

- Files are named `NNNN-kebab-case-title.md`, numbered in sequence and never renumbered.
- An architectural decision is one about hosting, framework, storage, transport, deployment, or a pattern that the whole codebase follows.
- Once an ADR is accepted, its decision is not edited. To change a decision, we write a new ADR and set the old one's status to `Superseded by NNNN`. Small corrections, such as typos and links, are fine.
- `adr/README.md` indexes every ADR, and each new ADR adds a row to it.

## Consequences

- The reasoning lives in one place, so `CLAUDE.md` can give the stack in a few lines and point to the ADRs.
- The history of changed decisions stays visible, because superseded ADRs remain in the folder.
- Writing an ADR adds a small cost to each decision. Each ADR should stay under a page.
