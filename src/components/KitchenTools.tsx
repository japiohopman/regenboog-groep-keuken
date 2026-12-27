import { useMemo, useState } from "react";
import {
  convertUnitQuantity,
  type MeasurementUnitDefinition,
} from "../domain/units";

export type KitchenToolId =
  | "calculator"
  | "portions"
  | "capacity"
  | "rice"
  | "pasta"
  | "potatoes"
  | "units"
  | "cupsToGrams";

export interface KitchenToolDefinition {
  id: KitchenToolId;
  label: string;
  shortLabel: string;
  description: string;
  icon: string;
}

export const KITCHEN_TOOLS: readonly KitchenToolDefinition[] = [
  {
    id: "calculator",
    label: "Rekenmachine",
    shortLabel: "Rekenen",
    description: "Snel rekenen tijdens het koken",
    icon: "＋",
  },
  {
    id: "portions",
    label: "Porties & hoeveelheden",
    shortLabel: "Porties",
    description: "Aantallen, porties en keukenrichtlijnen",
    icon: "⚖",
  },
  {
    id: "rice",
    label: "Rijstcalculator",
    shortLabel: "Rijst",
    description: "Droge rijst opschalen naar het aantal porties",
    icon: "🍚",
  },
  {
    id: "pasta",
    label: "Pastacalculator",
    shortLabel: "Pasta",
    description: "Droge pasta berekenen met jullie eigen norm",
    icon: "🍝",
  },
  {
    id: "potatoes",
    label: "Aardappelcalculator",
    shortLabel: "Aardappel",
    description: "Aardappelen berekenen met jullie eigen norm",
    icon: "🥔",
  },
  {
    id: "units",
    label: "Eenheden omrekenen",
    shortLabel: "Eenheden",
    description: "Gram, kilo, ounce, milliliter, liter en cups",
    icon: "⇄",
  },
  {
    id: "cupsToGrams",
    label: "Cups naar gram",
    shortLabel: "Cups → g",
    description: "Met een aparte factor per ingrediënt",
    icon: "🥣",
  },
  {
    id: "capacity",
    label: "Bezetting & capaciteit",
    shortLabel: "Capaciteit",
    description: "Bekijk de huidige keukenuitgangspunten",
    icon: "▥",
  },
];

export function getKitchenTool(id: KitchenToolId): KitchenToolDefinition {
  const tool = KITCHEN_TOOLS.find((item) => item.id === id);
  if (!tool) throw new Error(`Unknown kitchen tool: ${id}`);
  return tool;
}

export function ToolModeSelector({
  activeTool,
  onSelect,
}: {
  activeTool: KitchenToolId;
  onSelect: (id: KitchenToolId) => void;
}) {
  return (
    <nav className="tool-mode-switcher" aria-label="Wissel van hulpmiddel">
      {KITCHEN_TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={activeTool === tool.id ? "tool-mode-button active" : "tool-mode-button"}
          aria-pressed={activeTool === tool.id}
          onClick={() => onSelect(tool.id)}
        >
          <span aria-hidden="true">{tool.icon}</span>
          <span>{tool.shortLabel}</span>
        </button>
      ))}
    </nav>
  );
}

function formatNumber(value: number, maximumFractionDigits = 2): string {
  return value.toLocaleString("nl-NL", { maximumFractionDigits });
}

function NumberInput({
  label,
  value,
  suffix,
  onChange,
  min = 0,
  step = "any",
  required = false,
}: {
  label: string;
  value: string;
  suffix?: string;
  onChange: (value: string) => void;
  min?: number;
  step?: string;
  required?: boolean;
}) {
  return (
    <label className="tool-field">
      <span>{label}</span>
      <span className="tool-input-with-unit">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
        />
        {suffix ? <small>{suffix}</small> : null}
      </span>
    </label>
  );
}

type NormKind = "rice" | "pasta" | "potatoes";

const NORM_COPY: Record<NormKind, {
  title: string;
  eyebrow: string;
  ingredient: string;
  note: string;
  baseQuantity: string;
  baseServings: string;
}> = {
  rice: {
    title: "Rijstcalculator",
    eyebrow: "DROGE RIJST",
    ingredient: "Droge rijst",
    note: "Bekende keukenstartnorm: 2.000 gram droge rijst voor 30 porties. Pas de basis aan wanneer het recept anders is.",
    baseQuantity: "2000",
    baseServings: "30",
  },
  pasta: {
    title: "Pastacalculator",
    eyebrow: "DROGE PASTA",
    ingredient: "Droge pasta",
    note: "Vul de hoeveelheid en het aantal porties uit jullie eigen recept of keukenafspraak in. Er is nog geen vaste pastanorm bevestigd.",
    baseQuantity: "",
    baseServings: "30",
  },
  potatoes: {
    title: "Aardappelcalculator",
    eyebrow: "RAUWE AARDAPPELEN",
    ingredient: "Rauwe aardappelen",
    note: "Vul de hoeveelheid en het aantal porties uit jullie eigen recept of keukenafspraak in. De serveerrichtlijn van 200 gram zetmeel is niet automatisch hetzelfde als de rauwe inkoophoeveelheid.",
    baseQuantity: "",
    baseServings: "30",
  },
};

export function ServingNormTool({
  kind,
  targetServings,
}: {
  kind: NormKind;
  targetServings: number;
}) {
  const copy = NORM_COPY[kind];
  const [baseQuantity, setBaseQuantity] = useState(copy.baseQuantity);
  const [baseServings, setBaseServings] = useState(copy.baseServings);
  const [target, setTarget] = useState(String(targetServings));
  const quantityValue = Number(baseQuantity);
  const baseServingsValue = Number(baseServings);
  const targetValue = Number(target);
  const valid = baseQuantity.trim() !== ""
    && baseServings.trim() !== ""
    && target.trim() !== ""
    && Number.isFinite(quantityValue)
    && quantityValue > 0
    && Number.isSafeInteger(baseServingsValue)
    && baseServingsValue > 0
    && Number.isSafeInteger(targetValue)
    && targetValue >= 0;
  const perServing = valid ? quantityValue / baseServingsValue : null;
  const total = perServing === null ? null : perServing * targetValue;

  return (
    <section className="tool-calc">
      <div className="tool-calc-intro">
        <span className="tool-calc-icon" aria-hidden="true">{kind === "rice" ? "🍚" : kind === "pasta" ? "🍝" : "🥔"}</span>
        <div>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>{copy.title}</h2>
          <p>{copy.note}</p>
        </div>
      </div>

      <div className="tool-input-grid">
        <NumberInput
          label="Hoeveelheid in de basis"
          value={baseQuantity}
          suffix="gram"
          onChange={setBaseQuantity}
          required
        />
        <NumberInput
          label="Voor aantal porties"
          value={baseServings}
          suffix="porties"
          onChange={setBaseServings}
          min={1}
          step="1"
          required
        />
        <NumberInput
          label="Te bereiden porties"
          value={target}
          suffix="porties"
          onChange={setTarget}
          min={0}
          step="1"
          required
        />
      </div>

      {total !== null ? (
        <div className="tool-result-panel" aria-live="polite">
          <div className="tool-result-main">
            <small>Benodigd voor {formatNumber(targetValue, 0)} porties</small>
            <strong>{formatNumber(total)} g</strong>
            <span>{formatNumber(total / 1000)} kg {copy.ingredient.toLocaleLowerCase("nl-NL")}</span>
          </div>
          <div className="tool-result-details">
            <div><span>Per portie</span><strong>{formatNumber(perServing!)} g</strong></div>
            <div><span>Rekenfactor</span><strong>× {formatNumber(targetValue / baseServingsValue, 3)}</strong></div>
          </div>
        </div>
      ) : (
        <div className="tool-empty-result">
          <strong>Vul eerst de basisnorm in</strong>
          <p>Gebruik een hoeveelheid uit een gecontroleerd recept of een afgesproken keukenrichtlijn.</p>
        </div>
      )}

      <p className="tool-hint">
        De berekening schaalt alleen de opgegeven basis. Er wordt geen marge toegevoegd en de planning of bestellijst wordt niet aangepast.
        Deze norm is op dit moment invoer voor de berekening en wordt nog niet centraal opgeslagen.
      </p>
    </section>
  );
}

const UNIT_DEFINITIONS: readonly MeasurementUnitDefinition[] = [
  { code: "mg", dimension: "mass", baseUnitCode: "g", factorToBase: 0.001 },
  { code: "g", dimension: "mass", baseUnitCode: "g", factorToBase: 1 },
  { code: "kg", dimension: "mass", baseUnitCode: "g", factorToBase: 1000 },
  { code: "oz", dimension: "mass", baseUnitCode: "g", factorToBase: 28.349523125 },
  { code: "ml", dimension: "volume", baseUnitCode: "ml", factorToBase: 1 },
  { code: "l", dimension: "volume", baseUnitCode: "ml", factorToBase: 1000 },
  { code: "us_cup", dimension: "volume", baseUnitCode: "ml", factorToBase: 236.5882365 },
  { code: "metric_cup", dimension: "volume", baseUnitCode: "ml", factorToBase: 250 },
  { code: "us_fl_oz", dimension: "volume", baseUnitCode: "ml", factorToBase: 29.5735295625 },
  { code: "piece", dimension: "count", baseUnitCode: "piece", factorToBase: 1 },
  { code: "portion", dimension: "count", baseUnitCode: "piece", factorToBase: 1 },
];

const UNIT_LABELS: Record<string, string> = {
  mg: "Milligram (mg)",
  g: "Gram (g)",
  kg: "Kilogram (kg)",
  oz: "Ounce gewicht (oz)",
  ml: "Milliliter (ml)",
  l: "Liter (l)",
  us_cup: "US cup",
  metric_cup: "Metric cup (250 ml)",
  us_fl_oz: "US fluid ounce (fl oz)",
  piece: "Stuk",
  portion: "Portie (aantal)",
};

const UNIT_GROUPS = [
  { label: "Gewicht", dimension: "mass" },
  { label: "Volume", dimension: "volume" },
  { label: "Aantal", dimension: "count" },
] as const;

export function UnitConverterTool() {
  const [quantity, setQuantity] = useState("1");
  const [fromCode, setFromCode] = useState("kg");
  const [toCode, setToCode] = useState("g");

  const fromUnit = UNIT_DEFINITIONS.find((unit) => unit.code === fromCode)!;
  const compatibleUnits = UNIT_DEFINITIONS.filter((unit) => unit.dimension === fromUnit.dimension);
  const toUnit = compatibleUnits.find((unit) => unit.code === toCode) ?? compatibleUnits[0];
  const parsedQuantity = Number(quantity);

  const conversion = useMemo(() => {
    if (quantity.trim() === "" || !Number.isFinite(parsedQuantity) || parsedQuantity < 0) return null;
    try {
      return {
        result: convertUnitQuantity({
          quantity: parsedQuantity,
          fromUnitCode: fromCode,
          toUnitCode: toUnit.code,
          units: UNIT_DEFINITIONS,
        }),
        error: null,
      };
    } catch (error) {
      return { result: null, error: error instanceof Error ? error.message : "Omrekenen is niet gelukt." };
    }
  }, [quantity, fromCode, toUnit.code, parsedQuantity]);

  function changeFrom(nextCode: string) {
    setFromCode(nextCode);
    const nextUnit = UNIT_DEFINITIONS.find((unit) => unit.code === nextCode);
    if (!nextUnit) return;
    const nextTarget = UNIT_DEFINITIONS.find((unit) =>
      unit.dimension === nextUnit.dimension && unit.code !== nextCode
    );
    setToCode(nextTarget?.code ?? nextCode);
  }

  return (
    <section className="tool-calc">
      <div className="tool-calc-intro">
        <span className="tool-calc-icon" aria-hidden="true">⇄</span>
        <div>
          <p className="eyebrow">METRISCHE EENHEDEN & KEUKENMATEN</p>
          <h2>Eenheden omrekenen</h2>
          <p>Gewicht, volume en aantallen. Kies een bron- en doeleenheid binnen dezelfde soort maat.</p>
        </div>
      </div>

      <div className="tool-conversion-grid">
        <NumberInput label="Hoeveelheid" value={quantity} suffix="" onChange={setQuantity} />
        <label className="tool-field">
          <span>Van</span>
          <select value={fromCode} onChange={(event) => changeFrom(event.target.value)}>
            {UNIT_GROUPS.map((group) => (
              <optgroup key={group.dimension} label={group.label}>
                {UNIT_DEFINITIONS.filter((unit) => unit.dimension === group.dimension).map((unit) => (
                  <option key={unit.code} value={unit.code}>{UNIT_LABELS[unit.code]}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="tool-field">
          <span>Naar</span>
          <select value={toUnit.code} onChange={(event) => setToCode(event.target.value)}>
            {compatibleUnits.map((unit) => (
              <option key={unit.code} value={unit.code}>{UNIT_LABELS[unit.code]}</option>
            ))}
          </select>
        </label>
      </div>

      {conversion?.result ? (
        <div className="tool-result-panel" aria-live="polite">
          <div className="tool-result-main">
            <small>{formatNumber(parsedQuantity, 6)} {UNIT_LABELS[fromCode]} is</small>
            <strong>{formatNumber(conversion.result.quantity, 6)}</strong>
            <span>{UNIT_LABELS[toUnit.code]}</span>
          </div>
        </div>
      ) : (
        <div className="tool-empty-result" role={conversion?.error ? "alert" : undefined}>
          <strong>{conversion?.error ?? "Vul een geldige hoeveelheid in."}</strong>
        </div>
      )}

      <p className="tool-hint">
        1 gewicht-ounce (oz) = 28,3495 gram. Een US fluid ounce is een volume-eenheid en is dus iets anders.
        Een cup is volume; cups naar gram staat apart omdat daarvoor het ingrediënt nodig is.
      </p>
    </section>
  );
}

export function CupsToGramsTool() {
  const [ingredientName, setIngredientName] = useState("");
  const [cupQuantity, setCupQuantity] = useState("1");
  const [cupCode, setCupCode] = useState("us_cup");
  const [gramsPerCup, setGramsPerCup] = useState("");
  const [context, setContext] = useState("");

  const parsedQuantity = Number(cupQuantity);
  const parsedFactor = Number(gramsPerCup);
  const canCalculate = ingredientName.trim() !== ""
    && cupQuantity.trim() !== ""
    && gramsPerCup.trim() !== ""
    && Number.isFinite(parsedQuantity)
    && parsedQuantity >= 0
    && Number.isFinite(parsedFactor)
    && parsedFactor > 0;

  const conversion = useMemo(() => {
    if (!canCalculate) return null;
    const ingredientId = ingredientName.trim().toLocaleLowerCase("nl-NL");
    try {
      return convertUnitQuantity({
        quantity: parsedQuantity,
        fromUnitCode: cupCode,
        toUnitCode: "g",
        units: UNIT_DEFINITIONS,
        ingredientId,
        ingredientConversions: [{
          ingredientId,
          fromUnitCode: cupCode,
          toUnitCode: "g",
          factor: parsedFactor,
          ...(context.trim() ? { context: context.trim() } : {}),
        }],
      });
    } catch {
      return null;
    }
  }, [canCalculate, ingredientName, cupCode, parsedQuantity, parsedFactor, context]);

  return (
    <section className="tool-calc">
      <div className="tool-calc-intro">
        <span className="tool-calc-icon" aria-hidden="true">🥣</span>
        <div>
          <p className="eyebrow">INGREDIËNTSPECIFIEK</p>
          <h2>Cups naar gram</h2>
          <p>Dezelfde cup kan per ingrediënt een ander gewicht opleveren. Vul de keukenfactor voor dit ingrediënt in.</p>
        </div>
      </div>

      <div className="tool-input-grid">
        <label className="tool-field">
          <span>Ingrediënt</span>
          <input
            type="text"
            value={ingredientName}
            onChange={(event) => setIngredientName(event.target.value)}
            placeholder="Bijvoorbeeld: bloem"
          />
        </label>
        <NumberInput label="Aantal cups" value={cupQuantity} suffix="cups" onChange={setCupQuantity} />
        <label className="tool-field">
          <span>Type cup</span>
          <select value={cupCode} onChange={(event) => setCupCode(event.target.value)}>
            <option value="us_cup">US cup (236,59 ml)</option>
            <option value="metric_cup">Metric cup (250 ml)</option>
          </select>
        </label>
        <NumberInput
          label="Gewicht van 1 cup"
          value={gramsPerCup}
          suffix="gram"
          onChange={setGramsPerCup}
          required
        />
        <label className="tool-field">
          <span>Bron / bereidingsvorm (optioneel)</span>
          <input
            type="text"
            value={context}
            onChange={(event) => setContext(event.target.value)}
            placeholder="Bijvoorbeeld: afgestreken, droge rijst"
          />
        </label>
      </div>

      {conversion ? (
        <div className="tool-result-panel" aria-live="polite">
          <div className="tool-result-main">
            <small>{formatNumber(parsedQuantity, 4)} {cupCode === "us_cup" ? "US cups" : "metric cups"} {ingredientName.trim()} is</small>
            <strong>{formatNumber(conversion.quantity)} g</strong>
            <span>Met jullie ingestelde factor van {formatNumber(parsedFactor)} g per cup</span>
          </div>
        </div>
      ) : (
        <div className="tool-empty-result">
          <strong>Vul ingrediënt en keukenfactor in</strong>
          <p>Er is nog geen gevalideerde ingrediëntconversie uit de keukenbibliotheek geladen. Gebruik een gewicht uit jullie recept of een betrouwbare productspecificatie.</p>
        </div>
      )}

      <p className="tool-hint">
        Deze factor geldt alleen voor het genoemde ingrediënt en cup-type. De invoer wordt nog niet opgeslagen als vaste keukeninstelling en verandert geen recept of bestellijst.
      </p>
    </section>
  );
}
