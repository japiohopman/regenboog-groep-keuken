# Kitchen Tools workspace

**Status:** implementation draft in PR #38. This document describes the current implementation, not a production-ready release.

## Interaction model

The Tools launcher opens a catalog. On mobile it is a full-screen layer with large, named tool tiles. The catalog and selected workspace are rendered through a React portal directly under `document.body`, outside the fixed navigation and planner layout; fixed-position overlays therefore use the real viewport as their containing area. Selecting a tile opens a full-screen workspace. The **Tools** back control returns to the catalog; the close control returns to the exact underlying planner view. The catalog and workspace lock page scrolling while open and allow their own content to scroll.

On desktop, the launcher is a compact popover. Selecting a tool opens one draggable, minimizable calculator workspace. The mode selector changes the contents of that same workspace; it does not create another window or reset the workspace position.

All tool modes stay mounted while the workspace is open so switching modes does not reset their current inputs. The underlying planner remains mounted and its selected day, page and unsaved form state are not replaced by the Tools view.

## Implemented modes

- **Calculator:** existing arithmetic calculator.
- **Portions & quantities:** existing planner portion/settings calculator.
- **Rice:** scales the configured dry-rice basis to the target number of portions.
- **Pasta:** scales a user-entered dry-pasta basis.
- **Potatoes:** scales a user-entered raw-potato basis.
- **Unit conversion:** converts within mass, volume or count dimensions.
- **Cups to grams:** uses a named ingredient and an explicit factor for the selected US or metric cup.
- **Capacity:** shows the current kitchen settings.

A backup/import action remains separate from the calculator modes.

## Kitchen data and assumptions

### Rice

The known kitchen starting norm is **2,000 g dry rice for 30 portions** (about 66.7 g per portion). It is prefilled in the rice tool and can be changed for a specific calculation.

### Pasta and potatoes

No fixed dry-pasta or raw-potato purchase norm has been confirmed in the kitchen rules. Their quantity basis is therefore blank until the user enters a quantity and the number of portions it serves. The 200 g per person served-starch guideline is not silently treated as a raw purchase norm.

### Cups and weight

A cup is a volume unit. Its mass depends on the ingredient and preparation/measurement method. The tool therefore requires:
- an ingredient name;
- a US cup (236.5882365 ml) or metric cup (250 ml);
- an explicit gram-per-cup factor;
- optionally, the source or preparation note.

This factor is currently entered for the calculation only. It is not saved as a kitchen-wide conversion yet. The future ingredient catalog will store verified, ingredient-specific conversion records and their context/source.

### Other unit definitions

- Mass: mg, g, kg and weight ounce (oz).
- Volume: ml, l, US cup, metric cup and US fluid ounce (fl oz).
- Count: piece and portion counts.

A weight ounce (oz) is not a US fluid ounce (fl oz). Standard conversions do not convert volume to mass.

## Data safety

- These tools calculate previews only.
- Nothing is automatically written to the planner, recipe library, order rounds or stock.
- Pasta/potato norms and cup factors are not yet persisted centrally.
- The calculation functions are imported from the shared TypeScript domain layer; the UI does not reimplement their formulas.

## Verification still required

The GitHub Actions build and domain tests must pass on the final PR head. The full-screen catalog and workspace also need visual testing on a real phone and a desktop browser before the change is considered ready to merge.
