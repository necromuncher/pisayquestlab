import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

const [inputDirectory, outputFile = "seeds/initial_questions.sql"] = process.argv.slice(2);
if (!inputDirectory) {
  console.error("Usage: npm run import:pdfs -- <pdf-directory> [output-sql-file]");
  process.exit(1);
}

const subjectInfo = {
  I: { subject: "science", label: "Science" },
  II: { subject: "math", label: "Mathematics" },
  III: { subject: "english", label: "English" },
};
const pdfFiles = (await readdir(inputDirectory))
  .filter((name) => /^PSHS NCE Mock Exam Set [A-Z] \(300 Items\)\.pdf$/i.test(name))
  .sort();
const textFiles = (await readdir(inputDirectory))
  .filter((name) => /^pshs_nce_seed_bank.*\.txt$/i.test(name))
  .sort();
if (pdfFiles.length === 0 && textFiles.length === 0) {
  throw new Error(`No supported PSHS NCE mock exam PDFs or seed-bank text files found in ${inputDirectory}`);
}

const questions = [];
const seenContent = new Map();
let duplicateCount = 0;

for (const fileName of pdfFiles) {
  const setMatch = fileName.match(/Set ([A-Z])/i);
  if (!setMatch) throw new Error(`Could not determine exam set from ${fileName}`);
  const setLabel = setMatch[1].toUpperCase();
  const parsed = await pdfParse(await readFile(path.join(inputDirectory, fileName)));
  const sections = parsed.text.matchAll(/SUBTEST\s+(I|II|III)\s*:/g);
  const markers = [...sections].map((match) => ({
    numeral: match[1],
    offset: match.index,
  }));
  if (markers.length !== 6) {
    throw new Error(`${fileName}: expected 3 question sections and 3 answer keys; found ${markers.length} markers.`);
  }

  for (let sectionIndex = 0; sectionIndex < 3; sectionIndex++) {
    const questionMarker = markers[sectionIndex * 2];
    const answerMarker = markers[sectionIndex * 2 + 1];
    const nextQuestionMarker = markers[sectionIndex * 2 + 2];
    const info = subjectInfo[questionMarker.numeral];
    if (answerMarker.numeral !== questionMarker.numeral) {
      throw new Error(`${fileName}: subject section and answer-key order do not match.`);
    }

    const questionText = parsed.text.slice(questionMarker.offset, answerMarker.offset);
    const answerText = parsed.text.slice(
      answerMarker.offset,
      nextQuestionMarker?.offset ?? parsed.text.length,
    );
    const answerKey = parseAnswerKey(answerText, fileName, info.label);
    const { questionsText, passages } = extractPassages(questionText, fileName, info.label);
    const parsedQuestions = parseQuestions(questionsText, fileName, info.label);
    if (parsedQuestions.length !== 100) {
      throw new Error(`${fileName} ${info.label}: expected 100 questions; found ${parsedQuestions.length}.`);
    }

    for (const question of parsedQuestions) {
      const correctLetter = answerKey.get(question.number);
      if (!correctLetter) {
        throw new Error(`${fileName} ${info.label}: missing answer for question ${question.number}.`);
      }
      const correctIndex = "ABCD".indexOf(correctLetter);
      const canonical = [
        question.prompt,
        ...question.options.slice().sort((left, right) => left.localeCompare(right)),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
      if (seenContent.has(canonical)) {
        const previous = seenContent.get(canonical);
        const correctOption = question.options[correctIndex];
        if (previous.correctOption !== correctOption) {
          throw new Error(
            `${fileName} ${info.label} item ${question.number}: duplicate ${previous.id} has conflicting correct answers.`,
          );
        }
        duplicateCount++;
        continue;
      }

      const id = `set-${setLabel.toLowerCase()}-${info.subject}-${String(question.number).padStart(3, "0")}`;
      const correctOption = question.options[correctIndex];
      seenContent.set(canonical, { correctOption, id });
      questions.push({
        id,
        subject: info.subject,
        topic: classifyTopic(info.subject, `${question.prompt} ${question.options.join(" ")}`),
        prompt: question.prompt,
        options: question.options,
        correctIndex,
        explanation: `Answer key: ${correctLetter}. Correct choice: ${correctOption}. The source exam provides no solution explanation.`,
        passage: passages.find(
          (passage) => question.number >= passage.startQuestion && question.number <= passage.endQuestion,
        ) ?? null,
      });
    }
    if (answerKey.size !== 100) {
      throw new Error(`${fileName} ${info.label}: expected 100 answer-key entries; found ${answerKey.size}.`);
    }
  }
}

const textSubjectInfo = {
  SCI: "science",
  MTH: "math",
  MATH: "math",
  ENG: "english",
};
const textGroups = new Map();
const textGroupNumbers = new Map();
const textIds = new Set();
const textPassages = new Map();
let textRecordCount = 0;

for (const fileName of textFiles) {
  const contents = (await readFile(path.join(inputDirectory, fileName), "utf8")).replace(/^\uFEFF/, "");
  for (const [lineIndex, line] of contents.split(/\r?\n/).entries()) {
    if (!line.startsWith("[")) continue;
    const match = line.match(
      /^\[([DEF])\|(SCI|MTH|MATH|ENG)\|(\d{1,3})\|([^|]+)\|([^\]]+)\]\s*(.*?)\s*\|\s*A\)\s*(.*?)\s*\|\s*B\)\s*(.*?)\s*\|\s*C\)\s*(.*?)\s*\|\s*D\)\s*(.*?)\s*\|\s*ANS:\s*([ABCD])\s*$/,
    );
    if (!match) {
      throw new Error(`${fileName}:${lineIndex + 1}: malformed question record.`);
    }

    const [, rawSetLabel, subjectCode, rawNumber, id, rawTopic, rawPrompt, ...answerFields] = match;
    const setLabel = rawSetLabel.toLowerCase();
    const subject = textSubjectInfo[subjectCode];
    const number = Number(rawNumber);
    const topic = rawTopic.trim();
    const rawPromptValue = rawPrompt.trim();
    const inlinePassage = rawPromptValue.match(/\[Passage\s+([A-Z]?\d+)\s*:\s*([\s\S]*?)\]/i);
    const passageLabel = topic.match(/\bPassage\s+([A-Z]?\d+)\b/i)?.[1]?.toUpperCase();
    const prompt = rawPromptValue.replace(/\[Passage\s+[A-Z]?\d+\s*:\s*[\s\S]*?\]\s*/i, "").trim();
    const options = answerFields.slice(0, 4).map((option) => option.trim());
    const correctLetter = answerFields[4];
    const groupKey = `${setLabel}-${subject}`;
    const expectedId = `${rawSetLabel}-${subjectCode}-${String(number).padStart(3, "0")}`;
    if (
      id !== expectedId ||
      number < 1 ||
      number > 100 ||
      !topic ||
      !prompt ||
      options.some((option) => !option) ||
      new Set(options).size !== 4
    ) {
      throw new Error(`${fileName}:${lineIndex + 1}: invalid metadata or answer options for ${id}.`);
    }
    if (!correctLetter || !"ABCD".includes(correctLetter)) {
      throw new Error(`${fileName}:${lineIndex + 1}: invalid answer key for ${id}.`);
    }
    if (textIds.has(id)) throw new Error(`${fileName}:${lineIndex + 1}: duplicate question ID ${id}.`);
    textIds.add(id);
    textRecordCount++;
    textGroups.set(groupKey, (textGroups.get(groupKey) ?? 0) + 1);
    const groupNumbers = textGroupNumbers.get(groupKey) ?? new Set();
    if (groupNumbers.has(number)) throw new Error(`${fileName}:${lineIndex + 1}: duplicate item number ${number} in ${groupKey}.`);
    groupNumbers.add(number);
    textGroupNumbers.set(groupKey, groupNumbers);
    if (inlinePassage) {
      const label = inlinePassage[1].toUpperCase();
      const content = inlinePassage[2].replace(/\s+/g, " ").trim();
      if (!content) throw new Error(`${fileName}:${lineIndex + 1}: passage ${label} has no content.`);
      const passageKey = `${groupKey}-${label}`;
      const existingPassage = textPassages.get(passageKey);
      if (existingPassage && existingPassage.content !== content) {
        throw new Error(`${fileName}:${lineIndex + 1}: conflicting content for passage ${label}.`);
      }
      textPassages.set(passageKey, { label, number: Number(label.match(/\d+/)?.[0]), content });
    }

    const correctIndex = "ABCD".indexOf(correctLetter);
    const canonical = canonicalQuestion(prompt, options);
    const correctOption = options[correctIndex];
    if (seenContent.has(canonical)) {
      const previous = seenContent.get(canonical);
      if (previous.correctOption !== correctOption) {
        throw new Error(`${fileName}:${lineIndex + 1}: duplicate ${previous.id} has a conflicting correct answer.`);
      }
      duplicateCount++;
      continue;
    }

    const questionId = `set-${setLabel}-${subject}-${String(number).padStart(3, "0")}`;
    seenContent.set(canonical, { correctOption, id: questionId });
    questions.push({
      id: questionId,
      subject,
      topic,
      prompt,
      options,
      correctIndex,
      explanation: `Answer key: ${correctLetter}. Correct choice: ${correctOption}. The source bank provides no solution explanation.`,
      passage: null,
      sourceSetLabel: setLabel,
      sourceQuestionNumber: number,
      sourcePassageLabel: passageLabel,
    });
  }
}

for (const question of questions) {
  if (!question.sourcePassageLabel) continue;
  const passageKey = `${question.sourceSetLabel}-${question.subject}-${question.sourcePassageLabel}`;
  const passage = textPassages.get(passageKey);
  if (!passage) {
    throw new Error(`${question.id}: topic references Passage ${question.sourcePassageLabel}, but no passage content was found.`);
  }
  const passageQuestions = questions
    .filter((entry) =>
      entry.sourceSetLabel === question.sourceSetLabel &&
      entry.subject === question.subject &&
      entry.sourcePassageLabel === question.sourcePassageLabel,
    )
    .map((entry) => entry.sourceQuestionNumber);
  question.passage = {
    number: passage.number,
    startQuestion: Math.min(...passageQuestions),
    endQuestion: Math.max(...passageQuestions),
    content: passage.content,
  };
}

if (textFiles.length > 0) {
  const expectedGroups = ["d", "e", "f"].flatMap((set) =>
    ["science", "math", "english"].map((subject) => `${set}-${subject}`),
  );
  const invalidGroups = expectedGroups.filter((group) => {
    const numbers = textGroupNumbers.get(group);
    return numbers?.size !== 100 || Array.from({ length: 100 }, (_, index) => index + 1).some((number) => !numbers.has(number));
  });
  if (textRecordCount !== 900 || invalidGroups.length > 0) {
    throw new Error(
      `Text seed bank must contain 100 questions in each D/E/F subject section (900 total); ` +
        `found ${textRecordCount} records and groups ${JSON.stringify(Object.fromEntries(textGroups))}.`,
    );
  }
}

const sql = buildSql(questions);
const resolvedOutput = path.resolve(outputFile);
await mkdir(path.dirname(resolvedOutput), { recursive: true });
await writeFile(resolvedOutput, sql, "utf8");
console.log(
  `Imported ${questions.length} unique questions from ${pdfFiles.length} PDFs and ${textFiles.length} text banks; ` +
    `skipped ${duplicateCount} exact-content duplicates. Wrote ${resolvedOutput}.`,
);
for (const subject of ["science", "math", "english"]) {
  console.log(`${subject}: ${questions.filter((question) => question.subject === subject).length}`);
}

function parseAnswerKey(text, fileName, subject) {
  const entries = new Map();
  for (const match of text.matchAll(/(\d{1,3})\s*([ABCD])/g)) {
    const number = Number(match[1]);
    if (number >= 1 && number <= 100) {
      if (entries.has(number)) {
        throw new Error(`${fileName} ${subject}: duplicate answer-key entry for question ${number}.`);
      }
      entries.set(number, match[2]);
    }
  }
  if (entries.size !== 100) {
    throw new Error(`${fileName} ${subject}: answer key contains ${entries.size} entries, expected 100.`);
  }
  return entries;
}

function parseQuestions(section, fileName, subject) {
  const blocks = [...section.matchAll(/(?:^|\n)\s*(\d{1,3})\.\s+([\s\S]*?)(?=\n\s*\d{1,3}\.\s+|$)/g)];
  return blocks.map((match, index) => {
    const number = Number(match[1]);
    if (number !== index + 1) {
      throw new Error(`${fileName} ${subject}: expected item ${index + 1}, found item ${number}.`);
    }
    const block = cleanPdfText(match[2]);
    const optionMarkers = [...block.matchAll(/([A-D])\)\s*/g)];
    let optionMatches;
    for (let markerIndex = optionMarkers.length - 1; markerIndex >= 0; markerIndex--) {
      if (optionMarkers[markerIndex][1] !== "A") continue;
      const sequence = [optionMarkers[markerIndex]];
      let after = markerIndex;
      for (const expectedLetter of ["B", "C", "D"]) {
        const nextIndex = optionMarkers.findIndex(
          (option, candidateIndex) => candidateIndex > after && option[1] === expectedLetter,
        );
        if (nextIndex === -1) break;
        after = nextIndex;
        sequence.push(optionMarkers[nextIndex]);
      }
      if (sequence.length === 4) {
        optionMatches = sequence;
        break;
      }
    }
    if (!optionMatches) {
      throw new Error(
        `${fileName} ${subject} item ${number}: could not find four ordered A-D options.`,
      );
    }
    const prompt = cleanPdfText(block.slice(0, optionMatches[0].index));
    const options = optionMatches.map((option, optionIndex) => {
      const valueStart = option.index + option[0].length;
      const valueEnd = optionMatches[optionIndex + 1]?.index ?? block.length;
      return cleanPdfText(block.slice(valueStart, valueEnd));
    });
    if (!prompt || options.some((option) => !option)) {
      throw new Error(`${fileName} ${subject} item ${number}: empty prompt or answer option.`);
    }
    return { number, prompt, options };
  });
}

function canonicalQuestion(prompt, options) {
  return [prompt, ...options.slice().sort((left, right) => left.localeCompare(right))]
    .join(" ")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function extractPassages(section, fileName, subject) {
  const markerPattern =
    /PASSAGE\s+(\d+)\s*\(For Questions\s+(\d{1,3})\s*[–—-]\s*(\d{1,3})\)\s*:\s*/gi;
  const markers = [...section.matchAll(markerPattern)];
  const passages = [];
  const removals = [];

  for (const marker of markers) {
    const start = Number(marker[2]);
    const end = Number(marker[3]);
    const contentStart = marker.index + marker[0].length;
    const nextQuestion = new RegExp(`(?:^|\\n)\\s*${start}\\.\\s+`).exec(section.slice(contentStart));
    if (!nextQuestion) {
      throw new Error(`${fileName} ${subject}: Passage ${marker[1]} has no matching question ${start}.`);
    }

    const questionOffset = contentStart + nextQuestion.index + nextQuestion[0].lastIndexOf(String(start));
    const content = cleanPdfText(section.slice(contentStart, questionOffset));
    if (!content) {
      throw new Error(`${fileName} ${subject}: Passage ${marker[1]} has no readable content.`);
    }
    passages.push({
      number: Number(marker[1]),
      startQuestion: start,
      endQuestion: end,
      content,
    });
    removals.push([marker.index, questionOffset]);
  }

  let questionsText = section;
  for (const [start, end] of removals.reverse()) {
    questionsText = questionsText.slice(0, start) + questionsText.slice(end);
  }
  return { questionsText, passages };
}

function cleanPdfText(value) {
  return value
    .replace(/PisayQuest Lab\s*[—-]\s*PSHS NCE Mock Examination Set [A-Z]\s*\(300 Items\)\s*Page\s*\d+\s*of\s*25/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyTopic(subject, text) {
  const normalized = text.toLowerCase();
  const has = (pattern) => pattern.test(normalized);

  if (subject === "science") {
    if (has(/experiment|independent variable|dependent variable|control setup|hypothesis|data|investigation|scientific method/)) {
      return "Scientific Inquiry";
    }
    if (has(/planet|earth|rock|soil|weather|climate|moon|solar system|volcano|tectonic|ocean|atmosphere|water cycle/)) {
      return "Earth and Space Science";
    }
    if (has(/force|motion|energy|electric|magnet|light|sound|heat|temperature|speed|velocity|gravity|friction|machine|matter|chemical|atom|molecule|mixture|solution/)) {
      return "Physical Science";
    }
    return "Life Science";
  }
  if (subject === "math") {
    if (has(/triangle|angle|circle|perimeter|area|volume|polygon|rectangle|square|coordinate|symmetry|radius|diameter/)) {
      return "Geometry and Measurement";
    }
    if (has(/probability|mean|median|mode|average|data|graph|chart|likelihood|outcome/)) {
      return "Statistics and Probability";
    }
    if (has(/ratio|proportion|percent|percentage|discount|rate|scale|unit price/)) {
      return "Ratio, Proportion, and Percent";
    }
    if (has(/equation|variable|expression|unknown|solve for|sequence|pattern|function|algebra/)) {
      return "Algebraic Thinking";
    }
    return "Number Sense and Operations";
  }
  if (has(/passage|paragraph|according to the (?:passage|text)|main idea|author's purpose|infer|inference/)) {
    return "Reading Comprehension";
  }
  if (has(/grammar|sentence|pronoun|verb|adjective|adverb|punctuation|parallel structure|clause|subject-verb|relative pronoun|spelling/)) {
    return "Grammar and Writing";
  }
  return "Vocabulary and Verbal Reasoning";
}

function buildSql(rows) {
  const statements = [
    "-- Generated from the provided PisayQuest Lab mock exam PDFs and tagged text seed banks.",
    "-- Explanations identify the keyed answer; source banks do not provide solution rationales.",
  ];
  for (let offset = 0; offset < rows.length; offset += 10) {
    const chunk = rows.slice(offset, offset + 10);
    const values = chunk.map((question) => {
      const fields = [
        question.id,
        question.subject,
        question.topic,
        question.prompt,
        JSON.stringify(question.options),
        question.correctIndex,
        question.explanation,
        question.passage?.number ?? null,
        question.passage?.startQuestion ?? null,
        question.passage?.endQuestion ?? null,
        question.passage?.content ?? null,
      ];
      return `(${fields.map(sqlValue).join(", ")})`;
    });
    statements.push(
      "INSERT INTO questions " +
        "(id, subject, topic, prompt, options_json, correct_index, explanation, passage_number, " +
        "passage_start_question, passage_end_question, passage_content) VALUES\n" +
        `${values.join(",\n")} ON CONFLICT(id) DO UPDATE SET ` +
        "subject = excluded.subject, topic = excluded.topic, prompt = excluded.prompt, " +
        "options_json = excluded.options_json, correct_index = excluded.correct_index, " +
        "explanation = excluded.explanation, passage_number = excluded.passage_number, " +
        "passage_start_question = excluded.passage_start_question, " +
        "passage_end_question = excluded.passage_end_question, passage_content = excluded.passage_content;",
    );
  }
  return `${statements.join("\n\n")}\n`;
}

function sqlValue(value) {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}
