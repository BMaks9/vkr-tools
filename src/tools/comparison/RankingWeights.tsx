import { useState, useEffect, useRef } from "react";

interface Props {
  criteria: string[];
  onWeightsChange: (weights: number[]) => void;
}

export default function RankingWeights({ criteria, onWeightsChange }: Props) {
  const [levels, setLevels] = useState<number[][]>(() =>
    criteria.map((_, i) => [i])
  );

  const [draggedItem, setDraggedItem] = useState<{
    criterionIdx: number;
    levelIdx: number;
  } | null>(null);

  const [dragOverLevel, setDragOverLevel] = useState<number | null>(null);

  const onChangeRef = useRef(onWeightsChange);
  onChangeRef.current = onWeightsChange;
  const prevCountRef = useRef(criteria.length);

  useEffect(() => {
    const prev = prevCountRef.current;
    const curr = criteria.length;
    prevCountRef.current = curr;

    if (curr > prev) {
      setLevels((lvls) => {
        const newIndices = Array.from(
          { length: curr - prev },
          (_, i) => prev + i
        );
        return [...lvls, ...newIndices.map((i) => [i])];
      });
    } else if (curr < prev) {
      setLevels(criteria.map((_, i) => [i]));
    }
  }, [criteria.length]);

  useEffect(() => {
    const n = levels.length;
    if (n === 0) return;

    const valueMap = new Map<number, number>();
    let total = 0;

    levels.forEach((level, li) => {
      const val = n - li;
      level.forEach((ci) => {
        valueMap.set(ci, val);
        total += val;
      });
    });

    if (total === 0) return;
    const w = criteria.map((_, i) => (valueMap.get(i) ?? 0) / total);
    onChangeRef.current(w);
  }, [levels, criteria.length]);

  const computeWeights = (): Map<number, number> => {
    const n = levels.length;
    const map = new Map<number, number>();
    let total = 0;
    levels.forEach((level, li) => {
      const val = n - li;
      level.forEach((ci) => {
        map.set(ci, val);
        total += val;
      });
    });
    if (total === 0) return map;
    for (const [k, v] of map) map.set(k, v / total);
    return map;
  };

  const weightsMap = computeWeights();
  const maxWeight = Math.max(...Array.from(weightsMap.values()), 0.001);

  // --- Drag & Drop (только на уровни — для объединения) ---
  const handleDragStart = (
    criterionIdx: number,
    levelIdx: number,
    e: React.DragEvent
  ) => {
    setDraggedItem({ criterionIdx, levelIdx });
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "");
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverLevel(null);
  };

  const handleDropOnLevel = (targetLevelIdx: number) => {
    if (!draggedItem) return;
    const { criterionIdx, levelIdx: srcIdx } = draggedItem;
    if (srcIdx === targetLevelIdx) {
      handleDragEnd();
      return;
    }

    const next = levels.map((l) => [...l]);
    next[srcIdx] = next[srcIdx].filter((ci) => ci !== criterionIdx);
    next[targetLevelIdx].push(criterionIdx);
    setLevels(next.filter((l) => l.length > 0));
    handleDragEnd();
  };

  // --- Кнопки ---
  const moveUp = (criterionIdx: number, levelIdx: number) => {
    const next = levels.map((l) => [...l]);
    if (next[levelIdx].length > 1) {
      next[levelIdx] = next[levelIdx].filter((ci) => ci !== criterionIdx);
      next.splice(levelIdx, 0, [criterionIdx]);
    } else if (levelIdx > 0) {
      [next[levelIdx - 1], next[levelIdx]] = [
        next[levelIdx],
        next[levelIdx - 1],
      ];
    }
    setLevels(next.filter((l) => l.length > 0));
  };

  const moveDown = (criterionIdx: number, levelIdx: number) => {
    const next = levels.map((l) => [...l]);
    if (next[levelIdx].length > 1) {
      next[levelIdx] = next[levelIdx].filter((ci) => ci !== criterionIdx);
      next.splice(levelIdx + 1, 0, [criterionIdx]);
    } else if (levelIdx < next.length - 1) {
      [next[levelIdx], next[levelIdx + 1]] = [
        next[levelIdx + 1],
        next[levelIdx],
      ];
    }
    setLevels(next.filter((l) => l.length > 0));
  };

  const sortedWeights = criteria
    .map((name, i) => ({ name, index: i, weight: weightsMap.get(i) ?? 0 }))
    .sort((a, b) => b.weight - a.weight);

  return (
    <div className="ranking-container">
      <div className="ranking-panel">
        <div className="ranking-label ranking-label-top">
          Наиболее важные
        </div>

        {levels.map((level, levelIdx) => (
          <div
            key={levelIdx}
            className={`ranking-level ${
              dragOverLevel === levelIdx ? "drag-over" : ""
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              if (draggedItem && draggedItem.levelIdx !== levelIdx) {
                setDragOverLevel(levelIdx);
              }
            }}
            onDragLeave={() =>
              setDragOverLevel((p) => (p === levelIdx ? null : p))
            }
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnLevel(levelIdx);
            }}
          >
            <div className="ranking-level-badge">
              {levels.length - levelIdx}
            </div>
            <div className="ranking-level-items">
              {level.map((ci) => (
                <div
                  key={ci}
                  className={`ranking-item ${
                    draggedItem?.criterionIdx === ci ? "dragging" : ""
                  }`}
                  draggable
                  onDragStart={(e) => handleDragStart(ci, levelIdx, e)}
                  onDragEnd={handleDragEnd}
                >
                  <span className="ranking-item-name">{criteria[ci]}</span>
                  <div className="ranking-item-controls">
                    <button
                      className="ranking-arrow"
                      onClick={() => moveUp(ci, levelIdx)}
                      disabled={levelIdx === 0 && level.length === 1}
                      title="Повысить важность"
                    >
                      &#9650;
                    </button>
                    <button
                      className="ranking-arrow"
                      onClick={() => moveDown(ci, levelIdx)}
                      disabled={
                        levelIdx === levels.length - 1 && level.length === 1
                      }
                      title="Понизить важность"
                    >
                      &#9660;
                    </button>
                  </div>
                </div>
              ))}
              {level.length > 1 && (
                <span className="ranking-equal-hint">= равная важность</span>
              )}
            </div>
          </div>
        ))}

        <div className="ranking-label ranking-label-bottom">
          Базовый (наименее важный)
        </div>
      </div>

      <div className="weights-panel">
        <h4>Веса критериев</h4>
        <div className="weights-display">
          {sortedWeights.map(({ name, index, weight }) => (
            <div key={index} className="weight-display-row">
              <span className="weight-display-name">{name}</span>
              <div className="weight-display-bar-bg">
                <div
                  className="weight-display-bar"
                  style={{ width: `${(weight / maxWeight) * 100}%` }}
                />
              </div>
              <span className="weight-display-value">
                {weight.toFixed(3).replace(".", ",")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
