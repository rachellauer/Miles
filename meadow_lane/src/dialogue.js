// What the neighbours actually say. Lines are chosen from personality ×
// friendship tier, with time-of-day and seasonal flavour mixed in, so the same
// villager sounds different in December at dusk than in June at breakfast.
import { friendshipTier } from './villagers.js';

const GREETINGS = {
  cheerful: {
    new: [
      "Oh! A new face on the lane. I'm so glad you're here.",
      "Hello hello! Isn't it a lovely day to be outside?",
      "You must be the new neighbour. Make yourself at home!",
    ],
    friendly: [
      "There you are! I was hoping I'd bump into you today.",
      "You always turn up right when the light's at its prettiest.",
      "I saved you a smile. Here — have it.",
    ],
    close: [
      "You know, this village was quieter before you moved in. Better now.",
      "I tell everyone about you. I hope that's alright!",
      "Whatever you're up to today, count me in.",
    ],
  },
  grumpy: {
    new: [
      "Hmph. Another neighbour. Don't go tramping through my flowerbeds.",
      "You're the new one. Fine. Just keep the noise down.",
      "I was having a perfectly quiet morning, you know.",
    ],
    friendly: [
      "You again. ...I suppose that's not the worst thing.",
      "Don't tell the others, but you're tolerable company.",
      "If you're going to stand there, at least stand there quietly.",
    ],
    close: [
      "I put the kettle on. Two cups. Don't read into it.",
      "You're the only one round here with any sense. Don't waste it.",
      "Fine, yes, I'm pleased to see you. Don't make a thing of it.",
    ],
  },
  peppy: {
    new: [
      "HI HI HI! Are you new?! You're new! This is the BEST!",
      "Oh wow oh wow, a neighbour! Do you like fishing? I love fishing!",
      "You have to see the whole village. Come on! Well — later. But soon!",
    ],
    friendly: [
      "There's my favourite person! Okay, top three. Top two!",
      "I have SO much to tell you and I've forgotten all of it!",
      "Race you to the river! ...Okay, walk you to the river.",
    ],
    close: [
      "Best friends stuff! We're doing best friends stuff right now!",
      "I decided you're officially part of my family. It's done. No takebacks.",
      "If you ever move away I will simply lie down in the road.",
    ],
  },
  thoughtful: {
    new: [
      "Welcome. A place like this takes a while to know. Be patient with it.",
      "Hello. I find new neighbours change a village in ways nobody predicts.",
      "You've picked a good spot. The light here is worth staying for.",
    ],
    friendly: [
      "I was just thinking about something. Now I've forgotten it — but hello.",
      "Do you ever notice how the village sounds different each month?",
      "It's good to see you. That's the whole thought, really.",
    ],
    close: [
      "I keep a little list of good things. You're on it, near the top.",
      "Some people arrive somewhere and it becomes home. You did that.",
      "Sit with me a moment. We don't have to say anything.",
    ],
  },
  sleepy: {
    new: [
      "Mm? Oh... hello. Sorry, I was somewhere else entirely.",
      "New neighbour, hm? That's nice... that's very nice...",
      "Don't mind me. I do most of my thinking with my eyes shut.",
    ],
    friendly: [
      "Oh good, it's you. I can keep dozing, then.",
      "I dreamt about the river last night. Or I was at the river. One of those.",
      "You're very restful to be around. That's a compliment.",
    ],
    close: [
      "I've decided you count as a comfortable chair. Highest praise, that.",
      "If I nod off mid-sentence, just wait. I always come back to it.",
      "Best nap I ever had was on a day you were about. Related, probably.",
    ],
  },
};

// Flavour that overrides the greeting some of the time.
const TIME_LINES = {
  dawn: [
    "You're up early. The whole village smells like wet grass right now.",
    "Nobody's about at this hour. Just us and the birds.",
    "Morning light makes everything look freshly painted, doesn't it?",
  ],
  day: [
    "Perfect afternoon for doing absolutely nothing useful.",
    "I've been out here so long I've lost track of the hour.",
    "Everyone's out today. It's practically a crowd, for us.",
  ],
  dusk: [
    "Look at that sky. It does this every evening and I never get bored.",
    "Nearly time to head in. I always leave it a bit too late.",
    "Evening's my favourite. The whole place goes gold.",
  ],
  night: [
    "You're out late! Mind how you go in the dark.",
    "It's so quiet now you can hear the river from here.",
    "I should be asleep. So should you, probably.",
  ],
};

const SEASON_LINES = {
  spring: [
    "Everything's coming up all at once. I can barely keep track.",
    "The blossom's out. It only lasts a week or two, so look properly.",
    "Spring makes me want to start about nine things and finish none.",
  ],
  summer: [
    "Too hot to do much. Perfect excuse, really.",
    "The bugs are out in force. Some of them are worth a fortune, you know.",
    "Long evenings. That's the best part of summer, I reckon.",
  ],
  autumn: [
    "The trees have gone all orange. Show-offs.",
    "There's a chill coming in off the water now. Won't be long.",
    "Autumn's when the village looks its absolute best. I'll hear no argument.",
  ],
  winter: [
    "Snow on the rooftops. Makes the whole lane look like a postcard.",
    "Cold enough to see your breath! I love it. I hate it. Both.",
    "Not much growing now. Good season for staying in and thinking.",
  ],
};

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// One line of conversation. Roughly a third of the time a villager will comment
// on the hour or the season instead of greeting you.
export function pickLine(villager, clock, rng) {
  const roll = rng();
  if (roll < 0.18) return pick(TIME_LINES[clock.phase] ?? TIME_LINES.day, rng);
  if (roll < 0.34) return pick(SEASON_LINES[clock.season] ?? SEASON_LINES.spring, rng);

  const byPersonality = GREETINGS[villager.personality] ?? GREETINGS.cheerful;
  const tier = friendshipTier(villager.friendship);
  return pick(byPersonality[tier] ?? byPersonality.new, rng);
}

// Shown the first time you talk to someone on a given day, when hearts go up.
export function friendshipNote(villager) {
  const tier = friendshipTier(villager.friendship);
  if (tier === 'close') return `${villager.name} is delighted to see you.`;
  if (tier === 'friendly') return `${villager.name} is warming to you.`;
  return `${villager.name} is getting to know you.`;
}
