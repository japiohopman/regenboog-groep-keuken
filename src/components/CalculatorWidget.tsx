import { useEffect, useState } from "react";

type Operator = "+" | "−" | "×" | "÷";

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "Fout";
  const rounded = Number(value.toPrecision(12));
  return rounded.toLocaleString("nl-NL", { useGrouping: false, maximumFractionDigits: 10 });
}

function calculate(left: number, right: number, operator: Operator): number | null {
  if (operator === "+") return left + right;
  if (operator === "−") return left - right;
  if (operator === "×") return left * right;
  if (operator === "÷") return right === 0 ? null : left / right;
  return null;
}

export default function CalculatorWidget({ active }: { active: boolean }) {
  const [display, setDisplay] = useState("0");
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  function reset() {
    setDisplay("0");
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(false);
  }

  function enterDigit(digit: string) {
    if (display === "Fout") reset();
    setDisplay((current) => waitingForOperand || current === "0" || current === "Fout"
      ? digit
      : current.length < 16 ? current + digit : current);
    setWaitingForOperand(false);
  }

  function enterDecimal() {
    if (display === "Fout") reset();
    if (waitingForOperand) {
      setDisplay("0,");
      setWaitingForOperand(false);
      return;
    }
    setDisplay((current) => current.includes(",") ? current : current + ",");
  }

  function useOperator(nextOperator: Operator) {
    if (display === "Fout") return;
    const inputValue = Number(display.replace(",", "."));
    if (!Number.isFinite(inputValue)) return;
    if (storedValue !== null && operator && !waitingForOperand) {
      const result = calculate(storedValue, inputValue, operator);
      if (result === null) {
        setDisplay("Fout");
        setStoredValue(null);
        setOperator(null);
        setWaitingForOperand(true);
        return;
      }
      setDisplay(formatNumber(result));
      setStoredValue(result);
    } else {
      setStoredValue(inputValue);
    }
    setOperator(nextOperator);
    setWaitingForOperand(true);
  }

  function equals() {
    if (storedValue === null || !operator || display === "Fout" || waitingForOperand) return;
    const inputValue = Number(display.replace(",", "."));
    const result = calculate(storedValue, inputValue, operator);
    if (result === null) {
      setDisplay("Fout");
      setStoredValue(null);
      setOperator(null);
      setWaitingForOperand(true);
      return;
    }
    const expression = `${formatNumber(storedValue)} ${operator} ${formatNumber(inputValue)}`;
    const resultText = formatNumber(result);
    setHistory((items) => [`${expression} = ${resultText}`, ...items].slice(0, 6));
    setDisplay(resultText);
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(true);
  }

  function percent() {
    if (display === "Fout") return;
    const value = Number(display.replace(",", "."));
    setDisplay(formatNumber(value / 100));
    setWaitingForOperand(true);
  }

  function addVat() {
    if (display === "Fout") return;
    const value = Number(display.replace(",", "."));
    const result = value * 1.21;
    const resultText = formatNumber(result);
    setHistory((items) => [`${formatNumber(value)} + 21% btw = ${resultText}`, ...items].slice(0, 6));
    setDisplay(resultText);
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(true);
  }

  function deleteLast() {
    if (display === "Fout" || waitingForOperand) {
      setDisplay("0");
      setWaitingForOperand(false);
      return;
    }
    setDisplay((current) => current.length <= 1 || (current.length === 2 && current.startsWith("-"))
      ? "0"
      : current.slice(0, -1));
  }

  useEffect(() => {
    if (!active) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        enterDigit(event.key);
      } else if (event.key === "." || event.key === ",") {
        event.preventDefault();
        enterDecimal();
      } else if (event.key === "+" || event.key === "-") {
        event.preventDefault();
        useOperator(event.key === "+" ? "+" : "−");
      } else if (event.key === "*") {
        event.preventDefault();
        useOperator("×");
      } else if (event.key === "/") {
        event.preventDefault();
        useOperator("÷");
      } else if (event.key === "%") {
        event.preventDefault();
        percent();
      } else if (event.key === "Enter" || event.key === "=") {
        event.preventDefault();
        equals();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        deleteLast();
      } else if (event.key === "Escape") {
        event.preventDefault();
        reset();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, display, storedValue, operator, waitingForOperand]);

  const buttons: { label: string; action: () => void; className?: string; span?: number }[] = [
    { label: "AC", action: reset, className: "calculator-key utility" },
    { label: "⌫", action: deleteLast, className: "calculator-key utility", },
    { label: "%", action: percent, className: "calculator-key utility" },
    { label: "÷", action: () => useOperator("÷"), className: "calculator-key operator" },
    { label: "7", action: () => enterDigit("7"), className: "calculator-key" },
    { label: "8", action: () => enterDigit("8"), className: "calculator-key" },
    { label: "9", action: () => enterDigit("9"), className: "calculator-key" },
    { label: "×", action: () => useOperator("×"), className: "calculator-key operator" },
    { label: "4", action: () => enterDigit("4"), className: "calculator-key" },
    { label: "5", action: () => enterDigit("5"), className: "calculator-key" },
    { label: "6", action: () => enterDigit("6"), className: "calculator-key" },
    { label: "−", action: () => useOperator("−"), className: "calculator-key operator" },
    { label: "1", action: () => enterDigit("1"), className: "calculator-key" },
    { label: "2", action: () => enterDigit("2"), className: "calculator-key" },
    { label: "3", action: () => enterDigit("3"), className: "calculator-key" },
    { label: "+", action: () => useOperator("+"), className: "calculator-key operator" },
    { label: "0", action: () => enterDigit("0"), className: "calculator-key calculator-zero" },
    { label: ",", action: enterDecimal, className: "calculator-key" },
    { label: "=", action: equals, className: "calculator-key equals" },
  ];

  return (
    <div className="calculator-widget">
      <div className="calculator-display" aria-live="polite">
        <small>{storedValue !== null && operator ? `${formatNumber(storedValue)} ${operator}` : "Rekenmachine"}</small>
        <output>{display}</output>
      </div>
      <div className="calculator-keypad">
        {buttons.map((button) => (
          <button type="button" key={button.label} className={button.className}
            onClick={button.action} aria-label={button.label === "⌫" ? "Laatste cijfer verwijderen" : button.label}>
            {button.label}
          </button>
        ))}
      </div>
      <button type="button" className="calculator-vat-button" onClick={addVat}>+ 21% btw</button>
      <div className="calculator-history">
        <div className="calculator-history-heading"><strong>Recent berekend</strong><span>Toetsenbord werkt ook</span></div>
        {history.length === 0
          ? <p>Nog geen berekeningen.</p>
          : history.map((item, index) => <div key={index}>{item}</div>)}
      </div>
    </div>
  );
}
