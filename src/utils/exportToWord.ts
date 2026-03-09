import {
  Document,
  Packer,
  Table,
  TableRow,
  TableCell,
  Paragraph,
  TextRun,
  AlignmentType,
  WidthType,
  BorderStyle,
} from "docx";
import { saveAs } from "file-saver";

/** Форматирование числа с запятой */
function fmt(n: number, digits = 3): string {
  return n.toFixed(digits).replace(".", ",");
}

const BORDER = {
  style: BorderStyle.SINGLE,
  size: 1,
  color: "000000",
};

const CELL_BORDERS = {
  top: BORDER,
  bottom: BORDER,
  left: BORDER,
  right: BORDER,
};

function cell(text: string, bold = false): TableCell {
  return new TableCell({
    borders: CELL_BORDERS,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text, bold, size: 22 })],
      }),
    ],
  });
}

function headerCell(text: string): TableCell {
  return new TableCell({
    borders: CELL_BORDERS,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text, bold: true, size: 22 })],
      }),
    ],
  });
}

export async function exportToWord(
  title: string,
  criteria: string[],
  alternatives: string[],
  weights: number[],
  scores: number[][],
  weightedSums: number[]
) {
  const headerRow = new TableRow({
    children: [
      headerCell("Критерий"),
      headerCell("Вес"),
      ...alternatives.map((a) => headerCell(a)),
    ],
  });

  const dataRows = criteria.map(
    (criterion, i) =>
      new TableRow({
        children: [
          cell(criterion),
          cell(fmt(weights[i])),
          ...alternatives.map((_, j) =>
            cell(scores[i]?.[j]?.toString() ?? "0")
          ),
        ],
      })
  );

  // Строка yj = Σαi·kij
  const formulaRow = new TableRow({
    children: [
      cell("yj = \u03A3\u03B1i\u00B7kij", true),
      cell(""),
      ...weightedSums.map((ws) => cell(fmt(ws), true)),
    ],
  });

  const table = new Table({
    rows: [headerRow, ...dataRows, formulaRow],
    width: { size: 100, type: WidthType.PERCENTAGE },
  });

  // Y = max(...)
  const maxVal = Math.max(...weightedSums);
  const winnerIdx = weightedSums.indexOf(maxVal);
  const winnerName = alternatives[winnerIdx];
  const yArgs = alternatives.map((_, j) => `y${j + 1}`).join(", ");

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [new TextRun({ text: title, bold: true, size: 28 })],
            alignment: AlignmentType.CENTER,
            spacing: { after: 300 },
          }),
          table,
          new Paragraph({
            spacing: { before: 200 },
            children: [
              new TextRun({
                text: `Y = max(${yArgs}) = ${fmt(maxVal)} (${winnerName})`,
                size: 22,
                bold: true,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${title || "comparison"}.docx`);
}

/**
 * HTML-таблица для копирования в буфер обмена (вставляется в Word с форматированием).
 */
export function buildResultsHtml(
  criteria: string[],
  alternatives: string[],
  weights: number[],
  scores: number[][],
  weightedSums: number[]
): string {
  const cellStyle =
    'style="border:1px solid #000;padding:4px 8px;text-align:center"';
  const headerStyle =
    'style="border:1px solid #000;padding:4px 8px;text-align:center;background:#f0f0f0;font-weight:bold"';

  let html =
    '<table style="border-collapse:collapse;font-family:Times New Roman,serif;font-size:12pt">';

  html += "<tr>";
  html += `<th ${headerStyle}>Критерий</th>`;
  html += `<th ${headerStyle}>Вес</th>`;
  alternatives.forEach((a) => {
    html += `<th ${headerStyle}>${a}</th>`;
  });
  html += "</tr>";

  criteria.forEach((criterion, i) => {
    html += "<tr>";
    html += `<td ${cellStyle}>${criterion}</td>`;
    html += `<td ${cellStyle}>${fmt(weights[i])}</td>`;
    alternatives.forEach((_, j) => {
      html += `<td ${cellStyle}>${scores[i]?.[j] ?? 0}</td>`;
    });
    html += "</tr>";
  });

  // yj = Σαi·kij
  html += "<tr>";
  html += `<td ${cellStyle}><b><i>y<sub>j</sub> = &Sigma;&alpha;<sub>i</sub>&middot;k<sub>ij</sub></i></b></td>`;
  html += `<td ${cellStyle}></td>`;
  weightedSums.forEach((ws) => {
    html += `<td ${cellStyle}><b>${fmt(ws)}</b></td>`;
  });
  html += "</tr>";

  html += "</table>";

  // Y = max(...)
  const maxVal = Math.max(...weightedSums);
  const winnerIdx = weightedSums.indexOf(maxVal);
  const winnerName = alternatives[winnerIdx];
  const yArgs = alternatives.map((_, j) => `y<sub>${j + 1}</sub>`).join(", ");
  html += `<p style="font-family:Times New Roman,serif;font-size:12pt;margin-top:8px"><b>Y = max(${yArgs}) = ${fmt(maxVal)} (${winnerName})</b></p>`;

  return html;
}
