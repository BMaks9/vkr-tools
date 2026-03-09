import { useState, useCallback } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { calculateAhpWeights } from "../../utils/weightCalculation";
import {
  exportToWord,
  buildResultsHtml,
} from "../../utils/exportToWord";
import RankingWeights from "./RankingWeights";

const SAATY_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const SAATY_LABELS: Record<number, string> = {
  1: "1 - Равная важность",
  3: "3 - Умеренное превосходство",
  5: "5 - Существенное превосходство",
  7: "7 - Значительное превосходство",
  9: "9 - Абсолютное превосходство",
};

/** Форматирование числа с запятой вместо точки */
function fmt(n: number, digits = 3): string {
  return n.toFixed(digits).replace(".", ",");
}

function tex(latex: string): string {
  return katex.renderToString(latex, { throwOnError: false });
}

function createMatrix(n: number): number[][] {
  return Array.from({ length: n }, () => Array(n).fill(1));
}

function createScores(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () =>
    Array(cols).fill(0),
  );
}

function formatFraction(val: number): string {
  if (val >= 1) return val.toString();
  const denom = Math.round(1 / val);
  return `1/${denom}`;
}

type Tab = "setup" | "weights";

export default function ComparisonTool() {
  const [title, setTitle] = useState("Сравнительный анализ");
  const [criteria, setCriteria] = useState([
    "Критерий 1",
    "Критерий 2",
    "Критерий 3",
  ]);
  const [alternatives, setAlternatives] = useState([
    "Альтернатива 1",
    "Альтернатива 2",
    "Альтернатива 3",
  ]);

  const [weightMethod, setWeightMethod] = useState<
    "ahp" | "base"
  >("ahp");
  const [ahpMatrix, setAhpMatrix] = useState(() =>
    createMatrix(3),
  );
  const [consistencyRatio, setConsistencyRatio] = useState(0);
  const [isConsistent, setIsConsistent] = useState(true);

  const [weights, setWeights] = useState<number[]>([]);
  const [weightsCalculated, setWeightsCalculated] =
    useState(false);

  const [scores, setScores] = useState(() =>
    createScores(3, 3),
  );

  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);

  const [activeTab, setActiveTab] = useState<Tab>("setup");
  const [editMode, setEditMode] = useState(true);

  // --- Смена метода ---
  const handleMethodChange = (method: "ahp" | "base") => {
    setWeightMethod(method);
    if (method === "ahp") {
      setWeightsCalculated(false);
    }
  };

  // --- Критерии ---
  const addCriterion = () => {
    const name = `Критерий ${criteria.length + 1}`;
    const newCriteria = [...criteria, name];
    setCriteria(newCriteria);

    const n = newCriteria.length;
    const newMatrix = createMatrix(n);
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - 1; j++) {
        newMatrix[i][j] = ahpMatrix[i][j];
      }
    }
    setAhpMatrix(newMatrix);
    setScores([...scores, Array(alternatives.length).fill(0)]);
    setWeightsCalculated(false);
  };

  const removeCriterion = (index: number) => {
    if (criteria.length <= 2) return;
    setCriteria(criteria.filter((_, i) => i !== index));
    setAhpMatrix(
      ahpMatrix
        .filter((_, i) => i !== index)
        .map((row) => row.filter((_, j) => j !== index)),
    );
    setScores(scores.filter((_, i) => i !== index));
    setWeightsCalculated(false);
  };

  const renameCriterion = (index: number, name: string) => {
    const updated = [...criteria];
    updated[index] = name;
    setCriteria(updated);
  };

  // --- Альтернативы ---
  const addAlternative = () => {
    setAlternatives([
      ...alternatives,
      `Альтернатива ${alternatives.length + 1}`,
    ]);
    setScores(scores.map((row) => [...row, 0]));
  };

  const removeAlternative = (index: number) => {
    if (alternatives.length <= 2) return;
    setAlternatives(alternatives.filter((_, i) => i !== index));
    setScores(
      scores.map((row) => row.filter((_, j) => j !== index)),
    );
  };

  const renameAlternative = (index: number, name: string) => {
    const updated = [...alternatives];
    updated[index] = name;
    setAlternatives(updated);
  };

  // --- AHP ---
  const setAhpValue = (i: number, j: number, value: number) => {
    const updated = ahpMatrix.map((row) => [...row]);
    updated[i][j] = value;
    updated[j][i] = 1 / value;
    setAhpMatrix(updated);
    setWeightsCalculated(false);
  };

  const calculateAhp = () => {
    const result = calculateAhpWeights(ahpMatrix);
    setWeights(result.weights);
    setConsistencyRatio(result.cr);
    setIsConsistent(result.consistent);
    setWeightsCalculated(true);
  };

  const handleBaseWeightsChange = useCallback(
    (newWeights: number[]) => {
      setWeights(newWeights);
      setWeightsCalculated(true);
    },
    [],
  );

  // --- Оценки ---
  const setScore = (ci: number, ai: number, value: number) => {
    const updated = scores.map((row) => [...row]);
    updated[ci][ai] = value;
    setScores(updated);
  };

  // --- Вставка ---
  const handlePaste = () => {
    const lines = pasteText.trim().split("\n");
    if (lines.length < 2) return;

    const headerCells = lines[0].split("\t");
    const newAlternatives = headerCells
      .slice(1)
      .map((s) => s.trim())
      .filter((s) => s);
    if (newAlternatives.length === 0) return;

    const newCriteria: string[] = [];
    const newScores: number[][] = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split("\t");
      if (cells.length < 2) continue;
      newCriteria.push(cells[0].trim());
      const rowScores = cells.slice(1).map((s) => {
        const n = parseFloat(s.trim().replace(",", "."));
        return isNaN(n) ? 0 : n;
      });
      while (rowScores.length < newAlternatives.length)
        rowScores.push(0);
      newScores.push(
        rowScores.slice(0, newAlternatives.length),
      );
    }

    if (newCriteria.length === 0) return;

    setCriteria(newCriteria);
    setAlternatives(newAlternatives);
    setScores(newScores);
    setAhpMatrix(createMatrix(newCriteria.length));
    setWeightsCalculated(false);
    setShowPaste(false);
    setPasteText("");
  };

  // --- Результаты ---
  const weightedSums = alternatives.map((_, j) =>
    weightsCalculated
      ? criteria.reduce(
          (sum, _, i) =>
            sum + (weights[i] ?? 0) * (scores[i]?.[j] ?? 0),
          0,
        )
      : 0,
  );

  const getRanks = (): number[] => {
    if (!weightsCalculated) return alternatives.map(() => 0);
    const indexed = weightedSums.map((s, i) => ({ s, i }));
    indexed.sort((a, b) => b.s - a.s);
    const ranks = new Array(alternatives.length).fill(0);
    let rank = 1;
    for (let k = 0; k < indexed.length; k++) {
      if (k > 0 && indexed[k].s < indexed[k - 1].s) {
        rank = k + 1;
      }
      ranks[indexed[k].i] = rank;
    }
    return ranks;
  };

  const ranks = getRanks();
  const hasScores = scores.some((row) =>
    row.some((s) => s > 0),
  );

  // --- Экспорт ---
  const handleExportWord = async () => {
    await exportToWord(
      title,
      criteria,
      alternatives,
      weights,
      scores,
      weightedSums,
    );
  };

  const handleCopyTable = async () => {
    const html = buildResultsHtml(
      criteria,
      alternatives,
      weights,
      scores,
      weightedSums,
    );
    try {
      const blob = new Blob([html], { type: "text/html" });
      const item = new ClipboardItem({ "text/html": blob });
      await navigator.clipboard.write([item]);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      const el = document.createElement("div");
      el.innerHTML = html;
      document.body.appendChild(el);
      const range = document.createRange();
      range.selectNode(el);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  // --- KaTeX формулы ---
  const formulaRow = tex(
    "y_j = \\sum_{i=1}^{n} \\alpha_i \\cdot k_{ij}",
  );

  const buildMaxFormula = () => {
    const maxVal = Math.max(...weightedSums);
    const winnerIdx = weightedSums.indexOf(maxVal);
    const winnerName = alternatives[winnerIdx];
    const yArgs = alternatives
      .map((_, j) => `y_{${j + 1}}`)
      .join(",\\, ");
    const latex = `Y = \\max(${yArgs}) = ${fmt(maxVal)}\\;\\;(\\text{${winnerName}})`;
    return tex(latex);
  };

  return (
    <div className="comparison-tool">
      {/* ===== Результирующая таблица (всегда сверху) ===== */}
      <div className="card">
        <div className="card-header results-header">
          <span className="results-title">
            {title || "Сравнительный анализ"}
          </span>
          <div className="results-actions">
            <button
              className={`btn btn-sm ${editMode ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setEditMode(!editMode)}
            >
              {editMode ? "Просмотр" : "Редактирование"}
            </button>
            {weightsCalculated && hasScores && (
              <>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={handleCopyTable}
                >
                  {copySuccess
                    ? "Скопировано!"
                    : "Копировать для Word"}
                </button>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={handleExportWord}
                >
                  Скачать .docx
                </button>
              </>
            )}
          </div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          <div className="table-container">
            <table className="table results-table">
              <thead>
                <tr>
                  <th>Критерий</th>
                  <th>Вес</th>
                  {alternatives.map((a, j) => (
                    <th key={j}>{a}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {criteria.map((c, i) => (
                  <tr key={i}>
                    <td className="row-header">{c}</td>
                    <td className="weight-cell">
                      {weightsCalculated
                        ? fmt(weights[i] ?? 0)
                        : "\u2014"}
                    </td>
                    {alternatives.map((_, j) => (
                      <td key={j}>
                        {editMode ? (
                          <input
                            type="number"
                            className="score-input"
                            value={scores[i]?.[j] || ""}
                            onChange={(e) =>
                              setScore(
                                i,
                                j,
                                Number(e.target.value),
                              )
                            }
                            min={0}
                            step={1}
                          />
                        ) : (
                          (scores[i]?.[j] ?? 0)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {weightsCalculated && hasScores && (
                  <>
                    <tr className="total-row">
                      <td
                        className="formula-cell"
                        dangerouslySetInnerHTML={{
                          __html: formulaRow,
                        }}
                      />
                      <td></td>
                      {weightedSums.map((ws, j) => (
                        <td key={j}>
                          <strong>{fmt(ws)}</strong>
                        </td>
                      ))}
                    </tr>
                    <tr className="rank-row">
                      <td>
                        <strong>Место</strong>
                      </td>
                      <td></td>
                      {ranks.map((r, j) => (
                        <td
                          key={j}
                          className={
                            r === 1 ? "rank-winner" : ""
                          }
                        >
                          <strong>{r}</strong>
                        </td>
                      ))}
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
          {weightsCalculated && hasScores && (
            <div
              className="formula-result"
              dangerouslySetInnerHTML={{
                __html: buildMaxFormula(),
              }}
            />
          )}
        </div>
      </div>

      {/* ===== Вкладки ===== */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === "setup" ? "active" : ""}`}
          onClick={() => setActiveTab("setup")}
        >
          Настройка сравнения
        </button>
        <button
          className={`tab ${activeTab === "weights" ? "active" : ""}`}
          onClick={() => setActiveTab("weights")}
        >
          Расчёт весов критериев
        </button>
      </div>

      <div className="card tab-card">
        <div className="card-body">
          {/* --- Вкладка: Настройка --- */}
          {activeTab === "setup" && (
            <div>
              <div className="form-group">
                <label>Название сравнения</label>
                <input
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Сравнение СУБД"
                />
              </div>

              <div className="setup-columns">
                <div className="setup-column">
                  <div className="column-header">
                    <h3>Критерии</h3>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={addCriterion}
                    >
                      + Добавить
                    </button>
                  </div>
                  {criteria.map((c, i) => (
                    <div key={i} className="list-item">
                      <input
                        className="input input-sm"
                        value={c}
                        onChange={(e) =>
                          renameCriterion(i, e.target.value)
                        }
                      />
                      {criteria.length > 2 && (
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => removeCriterion(i)}
                        >
                          x
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="setup-column">
                  <div className="column-header">
                    <h3>Альтернативы</h3>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={addAlternative}
                    >
                      + Добавить
                    </button>
                  </div>
                  {alternatives.map((a, i) => (
                    <div key={i} className="list-item">
                      <input
                        className="input input-sm"
                        value={a}
                        onChange={(e) =>
                          renameAlternative(i, e.target.value)
                        }
                      />
                      {alternatives.length > 2 && (
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => removeAlternative(i)}
                        >
                          x
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button
                className="btn btn-secondary"
                onClick={() => setShowPaste(!showPaste)}
                style={{ marginTop: "1rem" }}
              >
                {showPaste ? "Скрыть" : "Вставить из таблицы"}
              </button>

              {showPaste && (
                <div className="paste-section">
                  <p className="paste-hint">
                    Вставьте данные из Excel (Tab-separated).
                    Первая строка — названия альтернатив, первый
                    столбец — названия критериев, остальные
                    ячейки — оценки.
                  </p>
                  <textarea
                    className="paste-area"
                    value={pasteText}
                    onChange={(e) =>
                      setPasteText(e.target.value)
                    }
                    placeholder={
                      "\tPostgreSQL\tMySQL\tMongoDB\n\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c\t8\t7\t6\n\u041c\u0430\u0441\u0448\u0442\u0430\u0431\u0438\u0440\u0443\u0435\u043c\u043e\u0441\u0442\u044c\t7\t6\t9"
                    }
                    rows={6}
                  />
                  <button
                    className="btn btn-primary"
                    onClick={handlePaste}
                  >
                    Применить
                  </button>
                </div>
              )}
            </div>
          )}

          {/* --- Вкладка: Расчёт весов --- */}
          {activeTab === "weights" && (
            <div>
              <div className="method-selector">
                <label
                  className={`method-option ${weightMethod === "ahp" ? "active" : ""}`}
                >
                  <input
                    type="radio"
                    name="weightMethod"
                    checked={weightMethod === "ahp"}
                    onChange={() => handleMethodChange("ahp")}
                  />
                  Метод анализа иерархий (Саати) РАБОТАЕТ
                  ЧАСТИЧНО, НУЖНА ДОРАБОТКА
                </label>
                <label
                  className={`method-option ${weightMethod === "base" ? "active" : ""}`}
                >
                  <input
                    type="radio"
                    name="weightMethod"
                    checked={weightMethod === "base"}
                    onChange={() => handleMethodChange("base")}
                  />
                  Метод базового критерия
                </label>
              </div>

              {weightMethod === "ahp" ? (
                <div className="ahp-section">
                  <p className="hint">
                    Оцените относительную важность критериев
                    попарно по шкале Саати (1–9). Заполняется
                    только верхний треугольник — нижний
                    вычисляется автоматически.
                  </p>
                  <div className="table-container">
                    <table className="table ahp-table">
                      <thead>
                        <tr>
                          <th></th>
                          {criteria.map((c, i) => (
                            <th key={i}>{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {criteria.map((c, i) => (
                          <tr key={i}>
                            <td className="row-header">{c}</td>
                            {criteria.map((_, j) => (
                              <td
                                key={j}
                                className={
                                  i === j
                                    ? "diagonal"
                                    : i > j
                                      ? "reciprocal"
                                      : ""
                                }
                              >
                                {i === j ? (
                                  <span className="diagonal-value">
                                    1
                                  </span>
                                ) : i < j ? (
                                  <select
                                    className="ahp-select"
                                    value={
                                      ahpMatrix[i]?.[j] ?? 1
                                    }
                                    onChange={(e) =>
                                      setAhpValue(
                                        i,
                                        j,
                                        Number(e.target.value),
                                      )
                                    }
                                  >
                                    {SAATY_VALUES.map((v) => (
                                      <option key={v} value={v}>
                                        {SAATY_LABELS[v] ||
                                          v.toString()}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="reciprocal-value">
                                    {formatFraction(
                                      ahpMatrix[i]?.[j] ?? 1,
                                    )}
                                  </span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    className="btn btn-primary"
                    onClick={calculateAhp}
                    style={{ marginTop: "1rem" }}
                  >
                    Рассчитать веса
                  </button>

                  {weightsCalculated && (
                    <div className="weights-result">
                      <h4>Рассчитанные веса:</h4>
                      <p
                        className={`consistency ${isConsistent ? "consistent" : "inconsistent"}`}
                      >
                        Отношение согласованности (CR):{" "}
                        {fmt(consistencyRatio, 4)}
                        {isConsistent
                          ? " — матрица согласована"
                          : " — матрица НЕ согласована (CR >= 0,1), пересмотрите оценки"}
                      </p>
                      <div className="weights-list">
                        {criteria.map((c, i) => (
                          <div key={i} className="weight-item">
                            <span>{c}</span>
                            <span className="weight-value">
                              {fmt(weights[i] ?? 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="base-section">
                  <p className="hint">
                    Расположите критерии по важности: наиболее
                    важные сверху, базовый (наименее важный) —
                    снизу. Перетащите критерий на другой
                    уровень, чтобы объединить (равная важность).
                    Веса рассчитываются автоматически.
                  </p>
                  <RankingWeights
                    criteria={criteria}
                    onWeightsChange={handleBaseWeightsChange}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
