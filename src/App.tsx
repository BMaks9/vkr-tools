import { useState } from "react";
import ComparisonTool from "./tools/comparison/ComparisonTool";
import "./App.css";

type ToolId = "comparison";

interface ToolEntry {
  id: ToolId;
  name: string;
}

const TOOLS: ToolEntry[] = [
  { id: "comparison", name: "Сравнительный анализ" },
];

export default function App() {
  const [activeTool, setActiveTool] =
    useState<ToolId>("comparison");

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>VKRTools</h1>
          <p>Инструменты документации</p>
        </div>
        <nav className="sidebar-nav">
          {TOOLS.map((tool) => (
            <button
              key={tool.id}
              className={`sidebar-item ${activeTool === tool.id ? "active" : ""}`}
              onClick={() => setActiveTool(tool.id)}
            >
              {tool.name}
            </button>
          ))}
        </nav>
      </aside>
      <main className="main-content">
        {activeTool === "comparison" && <ComparisonTool />}
      </main>
    </div>
  );
}
