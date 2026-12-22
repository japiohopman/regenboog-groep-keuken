import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { PlanningPeriod } from "../types";

export interface CreatePlanningPeriodInput {
  name: string;
  startDate: string;
  endDate: string;
  sourcePeriodId: string;
  copyMenus: boolean;
  copyIngredients: boolean;
  copyTasks: boolean;
  copySettings: boolean;
}

export default function PlanningPeriodManager({
  periods,
  activePeriod,
  onSelect,
  onCreate,
  onArchive,
}: {
  periods: PlanningPeriod[];
  activePeriod: PlanningPeriod;
  onSelect: (id: string) => void;
  onCreate: (input: CreatePlanningPeriodInput) => void;
  onArchive: (id: string, archived: boolean) => void;
}) {
  const nextYear = new Date(activePeriod.startDate + "T12:00:00").getFullYear() + 1;
  const [expanded, setExpanded] = useState(false);
  const [name, setName] = useState(`Winteropvang ${nextYear}–${nextYear + 1}`);
  const [startDate, setStartDate] = useState(`${nextYear}-12-01`);
  const [endDate, setEndDate] = useState(`${nextYear + 1}-04-01`);
  const [sourcePeriodId, setSourcePeriodId] = useState(activePeriod.id);
  const [copyMenus, setCopyMenus] = useState(true);
  const [copyIngredients, setCopyIngredients] = useState(false);
  const [copyTasks, setCopyTasks] = useState(true);
  const [copySettings, setCopySettings] = useState(true);

  useEffect(() => {
    const year = new Date(activePeriod.startDate + "T12:00:00").getFullYear() + 1;
    setName(`Winteropvang ${year}–${year + 1}`);
    setStartDate(`${year}-12-01`);
    setEndDate(`${year + 1}-04-01`);
    setSourcePeriodId(activePeriod.id);
  }, [activePeriod.id, activePeriod.startDate]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !startDate || !endDate || startDate >= endDate) return;
    onCreate({ name: name.trim(), startDate, endDate, sourcePeriodId, copyMenus, copyIngredients, copyTasks, copySettings });
    setExpanded(false);
  }

  return (
    <section className="panel planning-period-manager">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PLANNINGSPERIODE</p>
          <h3>Winteropvang & seizoenen</h3>
        </div>
        <span className={activePeriod.status === "archived" ? "pill pill-neutral" : "pill pill-success"}>
          {activePeriod.status === "archived" ? "Archief" : "In gebruik"}
        </span>
      </div>
      <div className="planning-period-current">
        <label className="field-label" htmlFor="active-planning-period">Geselecteerde planning</label>
        <select id="active-planning-period" className="text-input" value={activePeriod.id} onChange={(event) => onSelect(event.target.value)}>
          {periods.map((period) => (
            <option key={period.id} value={period.id}>
              {period.name}{period.status === "archived" ? " · archief" : ""}
            </option>
          ))}
        </select>
        <p className="microcopy">
          {new Date(activePeriod.startDate + "T12:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })}
          {" t/m "}
          {new Date(new Date(activePeriod.endDate + "T12:00:00").getTime() - 86400000).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })}
          {" · sluit op "}
          {new Date(activePeriod.endDate + "T12:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <div className="planning-period-actions">
          <button type="button" className="button button-quiet" onClick={() => onArchive(activePeriod.id, activePeriod.status !== "archived")}>
            {activePeriod.status === "archived" ? "Planning heractiveren" : "Archiveren"}
          </button>
          <button type="button" className="button button-primary" onClick={() => setExpanded((value) => !value)}>
            {expanded ? "Sluiten" : "Nieuwe periode"}
          </button>
        </div>
      </div>
      {expanded && (
        <form className="planning-period-form" onSubmit={submit}>
          <div className="planning-period-form-grid">
            <label className="period-field period-field-wide">
              <span>Naam van de periode</span>
              <input className="text-input" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label className="period-field">
              <span>Startdatum (inclusief)</span>
              <input className="text-input" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required />
            </label>
            <label className="period-field">
              <span>Sluitingsdatum (exclusief)</span>
              <input className="text-input" type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} required />
            </label>
          </div>
          <label className="period-field">
            <span>Voorbeeldplanning</span>
            <select className="text-input" value={sourcePeriodId} onChange={(event) => setSourcePeriodId(event.target.value)}>
              {periods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}
            </select>
          </label>
          <p className="field-label">Wat wil je overnemen?</p>
          <div className="period-copy-options">
            <label><input type="checkbox" checked={copyMenus} onChange={(event) => setCopyMenus(event.target.checked)} /> Menu's en maaltijdsoorten</label>
            <label><input type="checkbox" checked={copyIngredients} onChange={(event) => setCopyIngredients(event.target.checked)} /> Ingrediënten en hoeveelheden</label>
            <label><input type="checkbox" checked={copyTasks} onChange={(event) => setCopyTasks(event.target.checked)} /> Mise-en-place taken</label>
            <label><input type="checkbox" checked={copySettings} onChange={(event) => setCopySettings(event.target.checked)} /> Keukeninstellingen en bezetting</label>
          </div>
          <p className="microcopy">De nieuwe periode krijgt eigen dagregistraties. Afgevinkte taken, bevestigingen en keukennotities worden niet gekopieerd. De sluitingsdatum zelf hoort niet meer bij de periode.</p>
          <div className="planning-period-submit">
            <button type="submit" className="button button-primary" disabled={!name.trim() || !startDate || !endDate || startDate >= endDate}>Periode aanmaken</button>
          </div>
        </form>
      )}
    </section>
  );
}
