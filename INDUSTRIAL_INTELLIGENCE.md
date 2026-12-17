# Industrial Intelligence

## Product position

DataForge becomes a premium Quality Engineering Platform: an operating system for
turning synthetic data into reproducible tests, release evidence and engineering decisions.

The product is structured around a single chain:

**Data -> Relationships -> Test Intelligence -> Automation -> Evidence -> Decision**

AI assists the chain but never becomes the source of truth. Data, schemas, test
results, policy checks and approvals remain explicit and inspectable.

## Visual direction

Industrial Intelligence combines technical precision with editorial restraint.
The interface is compact and architectural rather than decorative.

### Surface hierarchy

- Deep graphite backgrounds in dark mode.
- Warm graphite cards with fine borders.
- Cool data surfaces and restrained grid textures.
- Safety yellow is the primary command and attention color.
- Cyan is reserved for data flow and machine-readable states.
- Green is success; amber is review; red is failure or blocked state.

### Typography

- Display: `Space Grotesk` for names, headings and operational summaries.
- Interface: `DM Sans` for reading and controls.
- Data: `IBM Plex Mono` for identifiers, seeds, schemas, API values and results.

### Shape and density

- Use 6 px radii by default, with larger cards only for major architectural regions.
- Prefer cut corners, 1 px rules and segmented controls over large soft surfaces.
- Keep primary workflows dense but readable: 12/14/16 px spacing increments.
- Avoid oversized gradients, glossy effects and undifferentiated shadows.

## Component principles

1. **Every screen starts with an objective.** Show the active project, environment
   and the next recommended action.
2. **Group actions by engineering intent.** Generation, testing, automation and
   governance must remain distinguishable.
3. **Reveal complexity progressively.** Basic setup stays visible; technical
   configuration belongs in explicit advanced sections.
4. **Make state visible.** Dataset readiness, environment locks, policy outcomes,
   run status and release health must use consistent status language.
5. **Keep evidence beside decisions.** Results show seed, configuration, schema,
   environment, timestamps and responsible actions.
6. **Never let AI decide alone.** Suggestions are reviewable, attributable and
   explicitly separate from verified results.

## Navigation architecture

### Quality grid

- Overview
- Create data
- Test Intelligence
- Data and lifecycle

### Engineering

- Templates
- API and CI
- Governance and documentation

### Administration

- Workspace
- Organization and members
- Projects and environments
- Integrations and policy
- Plans and usage

The command palette remains the cross-domain entry point and should eventually
support entities such as requirements, test cases, runs, datasets and defects.

## Experience map

| Domain | Primary journey | Outcome |
| --- | --- | --- |
| Data Generation | Goal -> profile -> configuration -> seed -> preview -> export | Reproducible synthetic dataset |
| Relationships | Entities -> cardinality -> lifecycle -> integrity preview | Coherent multi-table data |
| Test Intelligence | Dataset/schema -> scenario -> contract -> result | Verified test evidence |
| Automation | Plan -> runner -> CI/export -> trend | Repeatable quality signal |
| AI Assistance | Context -> suggestion -> source review -> approval | Explainable next actions |
| Quality Analytics | Runs -> trends -> blockers -> coverage -> readiness | Release health |
| Engineering Workflow | Requirement -> test -> run -> defect -> release approval | End-to-end traceability |

## Stage 02 implementation priorities

1. Introduce a route-level page header component with project, environment,
   lifecycle and breadcrumb context.
2. Build a reusable status and evidence rail for data, runs and release decisions.
3. Rework the generator from a large form into a focused three-stage flow:
   intent, configuration and evidence.
4. Unify Test Intelligence under the same traceability map and make the active
   stage, readiness and next action explicit.
5. Convert key cards and panels to the Industrial Intelligence surface language.
6. Add route smoke tests and visual regression coverage for desktop and mobile.
