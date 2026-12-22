import type { AppSettings, DailyPlan, IngredientScope, PrepTask } from "../types";

const commonTasks = [
  "Voorraad en levering controleren",
  "Ingrediënten wassen, schillen en snijden",
  "Warme bereiding starten en tussentijds controleren",
  "Aparte maaltijd apart bereiden en duidelijk labelen",
  "Porties controleren (richtlijn: circa 500 g)",
  "Uitgifte klaarzetten en werkplek schoon achterlaten",
];

function tasksFor(date: string): PrepTask[] {
  const daySpecificTasks: PrepTask[] =
    date === "2026-12-25"
      ? [{
          id: date + "-prep-soak-jarpesie",
          text: "Voor zaterdag 26 december: 1,5 kg droge jarpesie/bonen afwegen en een nacht afgedekt in de koelkast weken.",
          done: false,
        }]
      : date === "2026-12-26"
        ? [
            {
              id: date + "-prep-soak-chickpeas",
              text: "Voor zondag 27 december: 1,5 kg droge kikkererwten afwegen, wassen en een nacht afgedekt in de koelkast weken.",
              done: false,
            },
            {
              id: date + "-prep-lentils",
              text: "Voor Harira: 1,5 kg rode linzen afwegen en wassen; niet weken, pas op de kookdag toevoegen.",
              done: false,
            },
          ]
        : [];

  const standardTasks = commonTasks.map((text, index) => ({
    id: date + "-task-" + (index + 1),
    text,
    done: false,
  }));

  return [...daySpecificTasks, ...standardTasks];
}

function day(
  date: string,
  weekday: string,
  menu: string,
  mealType: "daghap" | "maaltijdsoep" = "daghap",
  note = "",
): DailyPlan {
  return {
    date,
    weekday,
    mealType,
    usesRice: menu.toLocaleLowerCase().includes("rijst") || menu.toLocaleLowerCase().includes("moksi alesi"),
    riceScope: "regular" as IngredientScope,
    menu,
    separateMenu: "",
    dessert: "",
    note,
    status: "idee",
    ingredients: [],
    prepTasks: tasksFor(date),
  };
}

export const initialDays: DailyPlan[] = [
  day("2026-12-25", "Vrijdag", "Menu nog te bepalen", "daghap", "Vrijdag 25 december is eerste kerstdag. Kerstmenu nog kiezen."),
  day("2026-12-26", "Zaterdag", "Surinaamse kip ketjap met moksi alesi", "daghap", "Tweede kerstdag. Receptbasis voor 82 reguliere porties; bij vorst opschalen naar 222. Aparte groep vervalt op zaterdag."),
  day("2026-12-27", "Zondag", "Harira met Turks brood en yoghurt-tahindip", "maaltijdsoep", "Werkversie: 110 personen, 55 liter soep (500 ml p.p.), 28–29 grote Turkse broden en 8–10 kg yoghurt voor de dip. Hoeveelheden en productverpakkingen controleren in docs/recepten-kerstperiode.md."),
  day("2026-12-28", "Maandag", "Hachee met aardappelpuree en rode kool"),
  day("2026-12-29", "Dinsdag", "Kip-kerrie met rijst en groenten"),
  day("2026-12-30", "Woensdag", "Aardappel-preischotel met gehakt", "daghap", "Bestelling/levering voor de jaarwisseling tijdig afstemmen."),
  day("2026-12-31", "Donderdag", "Hutspot met gehaktbal en jus"),
  day("2027-01-01", "Vrijdag", "Chili con carne met rijst", "daghap", "Nieuwjaarsdag. Controleer openingstijden en leverafspraken."),
  day("2027-01-02", "Zaterdag", "Gehaktballen in jus met aardappelen en sperziebonen", "daghap", "Alleen de reguliere groep ingepland; aparte groep staat op nul."),
  day("2027-01-03", "Zondag", "Erwtensoep – maaltijdsoep", "maaltijdsoep", "Vaste soepdag. Aparte soep/maaltijd nog invullen."),
  day("2027-01-04", "Maandag", "Pasta met tomaten-groentesaus en kip"),
];

export const initialSettings: AppSettings = {
  scenario: "normal",
  standardPeople: 82,
  separatePeople: 28,
  frostStandardPeople: 222,
  frostSeparatePeople: 28,
  portions: { meatGrams: 100, vegetableGrams: 200, starchGrams: 200 },
  riceBatchGrams: 2000,
  riceBatchServings: 30,
};