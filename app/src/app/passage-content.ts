import { Question } from './models';

interface PassageRecord {
  set: string;
  number: number;
  start: number;
  end: number;
  content: string;
}

const PASSAGES: PassageRecord[] = [
  {
    set: 'a', number: 1, start: 51, end: 56,
    content: 'Bioluminescence is the natural production and emission of light by a living organism. Commonly observed in deep-sea creatures such as anglerfish, jellyfish, and certain species of squid, as well as terrestrial fireflies, this phenomenon results from a chemical reaction involving a light-emitting molecule called luciferin and an enzyme known as luciferase. Unlike incandescent light bulbs that generate significant heat alongside light, bioluminescence is remarkably efficient "cold light," producing almost zero thermal waste. Marine organisms rely on this biological glow to attract prey, confuse predators, and communicate in the pitch-black abyss of the ocean.',
  },
  {
    set: 'a', number: 2, start: 57, end: 62,
    content: 'The Banaue Rice Terraces in Ifugao, Philippines, are often hailed as the "Eighth Wonder of the World." Carved into the steep mountainsides over two millennia ago by indigenous ancestors using minimal tools, these stone-and-mud walled terraces follow the natural contours of the Cordillera mountains. Fed by an ancient, sustainable irrigation system harvesting water from the rainforests above, the terraces demonstrate extraordinary indigenous engineering, ecological harmony, and communal cooperation.',
  },
  {
    set: 'b', number: 1, start: 51, end: 56,
    content: 'Mangroves are salt-tolerant trees and shrubs that thrive in coastal intertidal zones across tropical regions like the Philippines. Their dense, tangled prop roots stabilize shorelines against erosion and absorb up to seventy percent of incoming wave energy during typhoons and storm surges. Beyond coastal defense, mangrove ecosystems serve as vital nurseries for juvenile fish, crabs, and shrimp, sustaining local fisheries while sequestering carbon at rates up to four times higher than mature terrestrial rainforests.',
  },
  {
    set: 'b', number: 2, start: 57, end: 62,
    content: "In 1928, Scottish bacteriologist Alexander Fleming returned from a holiday to find that a blue-green mold, Penicillium notatum, had accidentally contaminated one of his Petri dishes containing Staphylococcus bacteria. Observing closely, Fleming noticed a clear halo around the mold where the bacteria had been destroyed. Rather than discarding the ruined plate, he investigated the mold's antibacterial secretion, leading to the discovery of penicillin—the world's first widely used antibiotic that revolutionized modern medicine.",
  },
  {
    set: 'c', number: 1, start: 51, end: 56,
    content: 'Tarsiers are tiny primates native to parts of Southeast Asia, including Bohol, Samar, and Leyte in the Philippines. Measuring only about 10 to 15 centimeters in body length, a tarsier has extraordinarily large eyes—each eyeball is roughly the size of its entire brain—which provide acute night vision for hunting insects in the dark. Because tarsiers are highly sensitive to stress, noise, and bright flash photography, conservationists emphasize protecting their natural forest habitats rather than keeping them in stressful captivity.',
  },
  {
    set: 'c', number: 2, start: 57, end: 62,
    content: 'Solar desalination uses heat from the Sun to evaporate salty ocean or brackish water, leaving behind dissolved salts and minerals as the pure water vapor rises and condenses onto a cooler surface. While traditional desalination plants rely heavily on fossil fuels and can be costly to operate, passive solar stills offer a clean, low-cost alternative for remote coastal communities with abundant sunshine, though their daily fresh-water output is comparatively modest.',
  },
  {
    set: 'd', number: 1, start: 51, end: 56,
    content: 'Rainwater harvesting collects runoff from rooftops into storage tanks during wet months so households and gardens have water during drier spells. Filtering leaves and debris first keeps collected water cleaner, though stored water still requires proper treatment before drinking.',
  },
  {
    set: 'd', number: 2, start: 57, end: 62,
    content: 'Microorganisms such as yeasts and certain bacteria have long been used in fermentation, a process that converts sugars into acids, gases, or alcohol. In baking, carbon dioxide gas released by yeast causes dough to rise, creating a light and airy texture in bread.',
  },
  {
    set: 'e', number: 1, start: 51, end: 56,
    content: 'Composting transforms food scraps and yard trimmings into dark, nutrient-rich humus through the action of decomposers like fungi, worms, and bacteria. Mixing both "green" nitrogen-rich materials and "brown" carbon-rich materials helps maintain proper airflow and moisture without foul odors.',
  },
  {
    set: 'e', number: 2, start: 57, end: 62,
    content: 'Bridges are engineered to handle tension (pulling forces) and compression (pushing forces) safely. While beam bridges span shorter distances simply, suspension bridges use cables and tall towers to carry heavy loads across wide waterways.',
  },
  {
    set: 'f', number: 1, start: 51, end: 56,
    content: 'Urban tree planting helps lower local air temperatures through shade and transpiration while capturing fine airborne dust and providing habitat for birds and pollinators. Choosing native species adapted to local climate and soil improves survival rates and reduces maintenance needs.',
  },
  {
    set: 'f', number: 2, start: 57, end: 62,
    content: 'Analog clocks use rotating hands to show time continuously around a dial, whereas digital clocks display time directly as numerals. Many learners practice reading both so they can tell time accurately in any setting, from classrooms to exam halls.',
  },
];

export function restoreQuestionPassage(question: Question): Question {
  if (typeof question.passageContent === 'string' && question.passageContent.trim()) return question;

  const match = /^set-([a-f])-english-(\d{3})$/.exec(question.id);
  if (!match) return question;
  const questionNumber = Number(match[2]);
  const passage = PASSAGES.find(
    (entry) => entry.set === match[1] && questionNumber >= entry.start && questionNumber <= entry.end,
  );
  if (!passage) return question;

  return {
    ...question,
    passageNumber: passage.number,
    passageStartQuestion: passage.start,
    passageEndQuestion: passage.end,
    passageContent: passage.content,
  };
}
