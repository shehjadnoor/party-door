// how to play text for every game, party and solo

export const HELP = {
  faking: {
    goal: {
      en: "One person is faking and does not know the secret word. Catch them — or, if it is you, blend in.",
      bn: "একজন ফাঁকি দিচ্ছে, সে গোপন শব্দটা জানে না। তাকে ধরো — আর ফাঁকিবাজটা তুমি হলে সবার সাথে মিশে যাও।",
    },
    steps: {
      en: [
        "Look at your own screen only. Everyone sees the same word or place, except the faker. In Number mode the faker quietly gets a different number.",
        "Tap Ready, then give clues out loud during the talk time, or type one clue if the host picked typing.",
        "Talk it out, then everyone votes for who they think is faking. You cannot vote for yourself.",
        "The faker is caught only if they get strictly the most votes. A tie at the top means they escape.",
        "If caught (except in Number mode), the faker gets one last guess at the secret word.",
      ],
      bn: [
        "শুধু নিজের স্ক্রিনটাই দেখো। সবাই একই শব্দ বা জায়গা দেখবে, শুধু ফাঁকিবাজ দেখবে না। নাম্বার মোডে ফাঁকিবাজ চুপচাপ অন্য একটা নাম্বার পায়।",
        "রেডি চাপো, তারপর কথা বলার সময়ে মুখে ক্লু দাও। হোস্ট টাইপ মোড দিলে একটা ক্লু লিখে দাও।",
        "আড্ডা দিয়ে ঠিক করো, তারপর সবাই ভোট দাও কে ফাঁকি দিচ্ছে। নিজেকে ভোট দেওয়া যাবে না।",
        "ফাঁকিবাজ ধরা পড়বে শুধু যদি সে একাই সবচেয়ে বেশি ভোট পায়। ওপরে টাই হলে সে পালিয়ে যাবে।",
        "ধরা পড়লে (নাম্বার মোড ছাড়া) ফাঁকিবাজ গোপন শব্দটা ধরার শেষ একটা সুযোগ পায়।",
      ],
    },
    controls: {
      en: "Tap Ready, type a clue if asked, then tap a name to vote. The caught faker types their last guess.",
      bn: "রেডি চাপো, লাগলে ক্লু লেখো, তারপর নামে ট্যাপ করে ভোট দাও। ধরা পড়া ফাঁকিবাজ শেষ আন্দাজটা লিখবে।",
    },
    scoring: {
      en: "Caught: everyone who voted for the faker gets 100 points, the faker gets 100 if the last guess is right (150 for Mr. White), and any other impostor nobody caught gets 100. Escaped: each impostor and Mr. White gets 150 points.",
      bn: "ধরা পড়লে: যারা ফাঁকিবাজকে ভোট দিয়েছে তারা ১০০ পয়েন্ট করে পাবে, শেষ আন্দাজ ঠিক হলে ফাঁকিবাজ পাবে ১০০ (মিস্টার হোয়াইট হলে ১৫০), আর ধরা না পড়া অন্য ফাঁকিবাজ পাবে ১০০। পালিয়ে গেলে প্রত্যেক ফাঁকিবাজ আর মিস্টার হোয়াইট পাবে ১৫০ পয়েন্ট।",
    },
    example: {
      en: "The word is “cha”. Real players say “hot” and “adda”. The faker, who never saw it, says “cold” — and the room smells it.",
      bn: "শব্দটা “চা”। আসলরা বলল “গরম”, “আড্ডা”। ফাঁকিবাজ শব্দটা দেখেইনি, বলে ফেলল “ঠান্ডা” — সবাই বুঝে গেল।",
    },
    hint: {
      en: "Give a clue that proves you know, without handing the faker the answer.",
      bn: "এমন ক্লু দাও যাতে বোঝা যায় তুমি জানো, কিন্তু ফাঁকিবাজ উত্তরটা পেয়ে না যায়।",
    },
  },
  secret: {
    goal: {
      en: "Everyone gets a secret mission to pull off quietly during the hangout, without getting caught.",
      bn: "সবাই একটা করে গোপন মিশন পাবে। আড্ডার মাঝে চুপচাপ সেটা করে ফেলতে হবে, ধরা পড়া যাবে না।",
    },
    steps: {
      en: [
        "Read your own mission in secret, then tap Ready. Do not show your screen to anyone.",
        "During the hangout, do your mission as naturally as you can.",
        "When you have done it, tap Claim so everyone knows you are claiming it.",
        "If someone spotted you, they tap Caught on your name before it is settled.",
        "Someone else settles it: Done if it counts, Caught if you were busted. The host ends the round when time is up.",
      ],
      bn: [
        "নিজের মিশনটা গোপনে পড়ো, তারপর রেডি চাপো। স্ক্রিনটা কাউকে দেখিও না।",
        "আড্ডার মাঝে যতটা স্বাভাবিকভাবে পারো মিশনটা করে ফেলো।",
        "হয়ে গেলে ক্লেইম চাপো, যাতে সবাই জানে তুমি দাবি করছো।",
        "কেউ দেখে ফেললে, ঠিক হওয়ার আগেই সে তোমার নামে “ধরা পড়েছে” চাপবে।",
        "অন্য কেউ ঠিক করবে: হলে “হয়েছে”, ধরা পড়লে “ধরা পড়েছে”। সময় শেষ হলে হোস্ট রাউন্ড শেষ করবে।",
      ],
    },
    controls: {
      en: "Tap Ready, then Claim when done. Tap Caught on a claim you spotted, and Done or Caught to settle someone else's claim.",
      bn: "রেডি চাপো, হয়ে গেলে ক্লেইম চাপো। কারো দাবি ধরে ফেললে “ধরা পড়েছে” চাপো, আর অন্যের দাবি ঠিক করতে “হয়েছে” বা “ধরা পড়েছে” চাপো।",
    },
    scoring: {
      en: "A mission that counts is worth 100 points. If you are caught, the person who caught you gets 50 points instead.",
      bn: "মিশনটা হলে ১০০ পয়েন্ট। ধরা পড়লে যে ধরেছে সে পাবে ৫০ পয়েন্ট।",
    },
    example: {
      en: "Your mission says to get someone to say a certain word. You steer the chat there, they say it, and you tap Claim.",
      bn: "তোমার মিশন হলো কাউকে দিয়ে একটা নির্দিষ্ট শব্দ বলানো। কথাটা সেদিকে ঘুরিয়ে দিলে, সে বলে ফেলল, তুমি ক্লেইম চাপলে।",
    },
    hint: {
      en: "Act normal. The mission fails the moment it looks like a mission.",
      bn: "স্বাভাবিক থাকো। মিশন মনে হলেই ধরা পড়ে যাবে।",
    },
  },
  lie: {
    goal: {
      en: "Write a fake answer that sounds real, then find the one true answer hiding among the fakes.",
      bn: "এমন ভুয়া উত্তর লেখো যাতে আসল মনে হয়, তারপর ভুয়াগুলোর মাঝে লুকানো আসল উত্তরটা খুঁজে বের করো।",
    },
    steps: {
      en: [
        "Read the question and write a fake answer that could honestly be true.",
        "All the fakes are mixed with the real answer and shown without names.",
        "Vote for the answer you think is the real one. You cannot vote for your own.",
        "The real answer and who fooled whom are revealed.",
      ],
      bn: [
        "প্রশ্নটা পড়ে এমন ভুয়া উত্তর লেখো যেটা সত্যি হতেও পারে।",
        "সব ভুয়া উত্তরের সাথে আসলটা মিশিয়ে নাম ছাড়াই আসবে।",
        "যেটা আসল মনে হয় সেটায় ভোট দাও। নিজেরটায় ভোট দেওয়া যাবে না।",
        "শেষে আসল উত্তরটা আর কে কাকে ঠকিয়েছে সেটা খুলবে।",
      ],
    },
    controls: {
      en: "Type your fake answer, tap Lock, then tap the answer you believe is real.",
      bn: "ভুয়া উত্তরটা লেখো, লক চাপো, তারপর যেটা আসল মনে হয় সেটায় ট্যাপ করো।",
    },
    scoring: {
      en: "Voting for the real answer earns 100 points. Every person your fake fools earns you 50 points.",
      bn: "আসল উত্তরে ভোট দিলে ১০০ পয়েন্ট। তোমার ভুয়ায় যতজন ঠকবে, প্রতিজনের জন্য ৫০ পয়েন্ট করে পাবে।",
    },
    example: {
      en: "Question: “What do people put in cha?” Fakes like “ginger” and “cardamom” sit next to the real answer — pick carefully.",
      bn: "প্রশ্ন: “মানুষ চায়ে কী দেয়?” “আদা”, “এলাচ”-এর মতো ভুয়ার পাশেই আসলটা বসে আছে — ভেবেচিন্তে বেছে নাও।",
    },
    hint: {
      en: "A believable fake beats a funny one here.",
      bn: "এখানে মজার ভুয়ার চেয়ে বিশ্বাসযোগ্য ভুয়াই বেশি কাজ করে।",
    },
  },
  twotruths: {
    goal: {
      en: "One person tells two truths and one lie about themselves. Everyone else has to spot the lie.",
      bn: "একজন নিজের সম্পর্কে দুইটা সত্যি আর একটা মিথ্যা বলবে। বাকিদের মিথ্যাটা ধরতে হবে।",
    },
    steps: {
      en: [
        "The person whose turn it is writes 3 statements about themselves.",
        "They mark which one is the lie. Nobody else sees the mark.",
        "Everyone else votes for the statement they think is the lie.",
        "The lie is revealed, along with who spotted it and who got fooled.",
      ],
      bn: [
        "যার পালা, সে নিজের সম্পর্কে ৩টা কথা লিখবে।",
        "কোনটা মিথ্যা সেটা সে মার্ক করে রাখবে। বাকিরা সেটা দেখবে না।",
        "বাকি সবাই ভোট দেবে কোনটা মিথ্যা মনে হয়।",
        "শেষে মিথ্যাটা খুলবে, কে ধরেছে আর কে ঠকেছে সেটাও।",
      ],
    },
    controls: {
      en: "Type the 3 statements and tick “this is the lie”, or tap a statement to vote.",
      bn: "৩টা কথা লিখে “এটাই মিথ্যা” টিক দাও, অথবা ভোট দিতে একটা কথায় ট্যাপ করো।",
    },
    scoring: {
      en: "Spotting the lie earns 100 points. The storyteller earns 50 points for every person they fooled.",
      bn: "মিথ্যাটা ধরলে ১০০ পয়েন্ট। গল্প বলা জন যতজনকে ঠকাবে, প্রতিজনের জন্য ৫০ পয়েন্ট পাবে।",
    },
    example: {
      en: "“I can ride a bike”, “I have never flown”, “I met a cricketer” — one of these is made up. Which one?",
      bn: "“আমি সাইকেল চালাতে পারি”, “আমি কখনো প্লেনে উঠিনি”, “আমি একজন ক্রিকেটারের সাথে দেখা করেছি” — একটা বানানো। কোনটা?",
    },
    hint: {
      en: "Make the lie boring and the truths sound wild.",
      bn: "মিথ্যাটা সাধারণ রাখো, সত্যিগুলো শুনতে অদ্ভুত লাগুক।",
    },
  },
  maybe: {
    goal: {
      en: "A two-player guessing game: is your partner really seeing the word, or faking it? Maybe you both are.",
      bn: "দুইজনের আন্দাজের খেলা: তোমার মানুষটা কি সত্যিই শব্দটা দেখছে, নাকি ফাঁকি দিচ্ছে? হয়তো দুইজনই ফাঁকি দিচ্ছো।",
    },
    steps: {
      en: [
        "Look at your own screen only. You may see the word, or you may be faking — and the same goes for your partner.",
        "Tap Ready, then swap clues out loud, or type one clue each if typing is on.",
        "Each of you secretly calls it: is your partner Real or Faking?",
        "The truth comes out: both knew, one was faking, or both were faking.",
      ],
      bn: [
        "শুধু নিজের স্ক্রিন দেখো। তুমি শব্দটা দেখতেও পারো, ফাঁকিও দিতে পারো — তোমার মানুষটার বেলায়ও একই কথা।",
        "রেডি চাপো, তারপর মুখে ক্লু বদলাবদলি করো। টাইপ মোড থাকলে একটা করে ক্লু লেখো।",
        "দুইজনই গোপনে বলো: তোমার মানুষটা আসল, নাকি ফাঁকি দিচ্ছে?",
        "শেষে সত্যিটা বের হবে: দুইজনই জানতে, একজন ফাঁকি দিচ্ছিল, নাকি দুইজনই ফাঁকি দিচ্ছিলে।",
      ],
    },
    controls: {
      en: "Tap Ready, give your clue, then tap Real or Faking for your partner.",
      bn: "রেডি চাপো, ক্লু দাও, তারপর তোমার মানুষটার জন্য “আসল” বা “ফাঁকি দিচ্ছে” চাপো।",
    },
    scoring: {
      en: "Calling your partner correctly earns 100 points. Both of you can score in the same round.",
      bn: "তোমার মানুষটাকে ঠিকমতো ধরতে পারলে ১০০ পয়েন্ট। একই রাউন্ডে দুইজনই পয়েন্ট পেতে পারো।",
    },
    example: {
      en: "Your partner's clue is oddly vague. Are they bluffing — or do you just not know the word yourself?",
      bn: "তোমার মানুষটার ক্লুটা কেমন যেন ঝাপসা। সে কি ফাঁকি দিচ্ছে — নাকি তুমি নিজেই শব্দটা জানো না?",
    },
    hint: {
      en: "Never assume only one of you can be faking.",
      bn: "কখনো ধরে নিও না যে শুধু একজনই ফাঁকি দিতে পারে।",
    },
  },
  caption: {
    goal: {
      en: "Write the funniest answer to the prompt. The room votes, and the best caption wins.",
      bn: "প্রশ্নটার সবচেয়ে মজার উত্তর লেখো। সবাই ভোট দেবে, সেরা ক্যাপশনটাই জিতবে।",
    },
    steps: {
      en: [
        "Read the prompt and write your funniest answer.",
        "All answers appear without names, in a shuffled order.",
        "Vote for the funniest one. You cannot vote for your own.",
        "The winner is revealed. Tied top answers share the win.",
      ],
      bn: [
        "প্রশ্নটা পড়ে তোমার সবচেয়ে মজার উত্তরটা লেখো।",
        "সব উত্তর নাম ছাড়া, এলোমেলো 순서ে আসবে।",
        "সবচেয়ে মজারটায় ভোট দাও। নিজেরটায় ভোট দেওয়া যাবে না।",
        "জয়ীর নাম আসবে। ওপরে টাই হলে জয়টা ভাগ হয়ে যাবে।",
      ],
    },
    controls: {
      en: "Type your answer, tap Lock, then tap the answer you want to vote for.",
      bn: "উত্তরটা লেখো, লক চাপো, তারপর যেটায় ভোট দিতে চাও সেটায় ট্যাপ করো।",
    },
    scoring: {
      en: "The most-voted answer earns 100 points. If answers tie at the top, each tied writer gets 100. The audience crown, when on, adds 50 to its winner.",
      bn: "সবচেয়ে বেশি ভোট পাওয়া উত্তর পাবে ১০০ পয়েন্ট। ওপরে টাই হলে টাই হওয়া সবাই ১০০ করে পাবে। সবার ভোটের মুকুট চালু থাকলে সেটার জয়ী বাড়তি ৫০ পাবে।",
    },
    example: {
      en: "Prompt: “The rickshaw puller said…” — short, sharp answers usually beat long stories.",
      bn: "প্রশ্ন: “রিকশাওয়ালা বলল…” — লম্বা গল্পের চেয়ে ছোট, ধারালো উত্তরই সাধারণত জেতে।",
    },
    hint: {
      en: "Write for your friends' humour, not the world's.",
      bn: "সারা দুনিয়ার জন্য না, তোমার বন্ধুদের হাসির জন্য লেখো।",
    },
  },
  mostlikely: {
    goal: {
      en: "A “most likely to…” prompt appears. Vote for the friend it fits best and see who gets crowned.",
      bn: "একটা “কার ক্ষেত্রে সবচেয়ে খাটে…” প্রশ্ন আসবে। যার সাথে সবচেয়ে মেলে তাকে ভোট দাও, দেখো কে মুকুট পায়।",
    },
    steps: {
      en: [
        "Read the prompt, like “Most likely to fall asleep in class”.",
        "On separate phones, everyone votes in secret. You can even vote for yourself.",
        "On one phone, everyone points at once and the host taps the winner.",
        "The most-voted person is crowned. Ties share the crown.",
      ],
      bn: [
        "প্রশ্নটা পড়ো, যেমন “ক্লাসে ঘুমিয়ে পড়ার সম্ভাবনা কার বেশি”।",
        "আলাদা ফোনে সবাই গোপনে ভোট দেবে। নিজেকেও ভোট দেওয়া যায়।",
        "এক ফোনে খেললে সবাই একসাথে আঙুল দেখাবে, হোস্ট জয়ীকে ট্যাপ করবে।",
        "যে সবচেয়ে বেশি ভোট পাবে সে মুকুট পাবে। টাই হলে মুকুট ভাগ হবে।",
      ],
    },
    controls: {
      en: "Tap the name of the person the prompt fits best.",
      bn: "প্রশ্নটা যার সাথে সবচেয়ে মেলে তার নামে ট্যাপ করো।",
    },
    scoring: {
      en: "The crowned person gets 50 points, and everyone who voted for them gets 25. On one phone, only the crowned person gets the 50.",
      bn: "যে মুকুট পাবে সে পাবে ৫০ পয়েন্ট, আর যারা তাকে ভোট দিয়েছে তারা পাবে ২৫ করে। এক ফোনে খেললে শুধু মুকুট পাওয়া মানুষটাই ৫০ পাবে।",
    },
    example: {
      en: "“Most likely to reply after 3 days” — if the whole room picks the same friend, that friend takes the crown.",
      bn: "“৩ দিন পর রিপ্লাই দেওয়ার সম্ভাবনা কার বেশি” — সবাই একই বন্ধুকে বেছে নিলে মুকুটটা তারই।",
    },
    hint: {
      en: "Vote with the room, not just your own opinion.",
      bn: "শুধু নিজের মত না, পুরো আড্ডা কী ভাববে সেটা ভেবে ভোট দাও।",
    },
  },
  truthdare: {
    goal: {
      en: "The wheel picks someone, they choose Truth or Dare, and they do the card — or skip it for free.",
      bn: "চাকাটা একজনকে বেছে নেবে, সে সত্যি নাকি ডেয়ার বেছে নেবে, তারপর কার্ডটা করবে — অথবা ফ্রিতে স্কিপ করবে।",
    },
    steps: {
      en: [
        "The host spins, and one person is picked at random.",
        "That person chooses Truth or Dare.",
        "A card from the chosen deck appears. Do it for real, in the room.",
        "Tap Done if it happened, or Skip if not. Then the next round spins again.",
      ],
      bn: [
        "হোস্ট স্পিন করবে, একজনকে হুট করে বেছে নেওয়া হবে।",
        "সে বেছে নেবে সত্যি নাকি ডেয়ার।",
        "বেছে নেওয়া ডেক থেকে একটা কার্ড আসবে। সত্যি সত্যি আড্ডায় করে দেখাও।",
        "হয়ে গেলে “হয়েছে” চাপো, না হলে “স্কিপ”। তারপর পরের রাউন্ডে আবার স্পিন।",
      ],
    },
    controls: {
      en: "Host taps Spin. The picked person taps Truth or Dare, then Done or Skip.",
      bn: "হোস্ট স্পিন চাপবে। যার পালা সে সত্যি বা ডেয়ার চাপবে, তারপর “হয়েছে” বা “স্কিপ”।",
    },
    scoring: {
      en: "Doing the card earns 50 points. Skipping is always free — no points, no penalty, no questions.",
      bn: "কার্ডটা করলে ৫০ পয়েন্ট। স্কিপ সবসময় ফ্রি — পয়েন্টও নেই, শাস্তিও নেই, প্রশ্নও নেই।",
    },
    example: {
      en: "The wheel lands on you, you pick Dare, and the card says to sing one line loudly. Do it for 50, or skip for free.",
      bn: "চাকাটা তোমার ওপর থামল, তুমি ডেয়ার নিলে, কার্ডে লেখা জোরে এক লাইন গান গাও। ৫০ পয়েন্টের জন্য করো, বা ফ্রিতে স্কিপ করো।",
    },
    hint: {
      en: "Skip anything that does not feel right. That is the whole point of free skips.",
      bn: "যেটা ঠিক লাগছে না সেটা স্কিপ করো। ফ্রি স্কিপের মানেই এটা।",
    },
  },
  forehead: {
    goal: {
      en: "One person holds the phone on their forehead and cannot see the word. Everyone else shouts clues until they guess it.",
      bn: "একজন ফোনটা কপালে ধরবে, সে শব্দটা দেখতে পাবে না। বাকিরা ক্লু চেঁচিয়ে বলবে, সে আন্দাজ করবে।",
    },
    steps: {
      en: [
        "The holder puts the phone on their forehead, screen facing the others. The holder never sees the word.",
        "Everyone else sees the word and shouts clues — act it, describe it, but do not just say the word.",
        "The holder keeps guessing out loud while the timer runs.",
        "When they get it, the judge taps Correct and a new word appears. Stuck? Tap Pass for a new word, no penalty.",
        "When time runs out, the round ends and the next person holds the phone.",
      ],
      bn: [
        "যার পালা সে ফোনটা কপালে ধরবে, স্ক্রিনটা বাকিদের দিকে। সে শব্দটা কখনোই দেখবে না।",
        "বাকিরা শব্দটা দেখে ক্লু চেঁচিয়ে বলবে — অভিনয় করো, বর্ণনা দাও, কিন্তু শব্দটাই বলে দিও না।",
        "টাইমার চলতে থাকবে, আর সে মুখে আন্দাজ করতেই থাকবে।",
        "ধরে ফেললে যে দেখছে সে “ঠিক” চাপবে, নতুন শব্দ আসবে। আটকে গেলে “পাস” চাপো, নতুন শব্দ আসবে, কোনো শাস্তি নেই।",
        "সময় শেষ হলে রাউন্ড শেষ, পরের জন ফোনটা ধরবে।",
      ],
    },
    controls: {
      en: "The judge (or anyone, on one phone) taps Correct or Pass. The holder just talks and guesses.",
      bn: "যে দেখছে সে “ঠিক” বা “পাস” চাপবে। যার কপালে ফোন, সে শুধু কথা বলবে আর আন্দাজ করবে।",
    },
    scoring: {
      en: "The holder earns 20 points for every word guessed correctly before time runs out. Passing costs nothing.",
      bn: "সময় শেষ হওয়ার আগে প্রতিটা ঠিক আন্দাজের জন্য ফোন ধরা জন ২০ পয়েন্ট করে পাবে। পাস করলে কিছু কাটা যাবে না।",
    },
    example: {
      en: "The word is “rickshaw”. Friends shout “three wheels!” and “ding ding!” until the holder yells it out.",
      bn: "শব্দটা “রিকশা”। বন্ধুরা চেঁচাচ্ছে “তিন চাকা!”, “টুং টুং!” — শেষে সে চেঁচিয়ে বলে ফেলল।",
    },
    hint: {
      en: "Pass fast on hard words. Easy words are worth the same 20.",
      bn: "কঠিন শব্দে ঝটপট পাস করো। সহজ শব্দেও একই ২০ পয়েন্ট।",
    },
  },
  bomb: {
    goal: {
      en: "A category appears and a hidden bomb is ticking. Say something that fits, pass it on, and do not be holding it when it blows.",
      bn: "একটা ক্যাটাগরি আসবে, আর লুকানো বোমাটা টিকটিক করবে। মিলে যায় এমন কিছু বলো, পাস করে দাও, ফাটার সময় যেন তোমার হাতে না থাকে।",
    },
    steps: {
      en: [
        "The category shows for everyone, and one person starts holding the bomb.",
        "The holder says out loud something that fits the category.",
        "Then they tap Pass, and the bomb jumps to a random other player.",
        "The fuse is hidden and random — calm, normal or fast, as the host set it.",
        "When it explodes, whoever is holding it loses the round.",
      ],
      bn: [
        "ক্যাটাগরিটা সবাই দেখবে, একজন বোমাটা হাতে নিয়ে শুরু করবে।",
        "যার হাতে বোমা, সে ক্যাটাগরির সাথে মেলে এমন কিছু মুখে বলবে।",
        "তারপর সে পাস চাপবে, বোমাটা হুট করে অন্য কারো কাছে চলে যাবে।",
        "ফিউজটা লুকানো আর হুট করে ঠিক হয় — হোস্ট যেমন দিয়েছে: ধীর, স্বাভাবিক বা দ্রুত।",
        "ফাটলে যার হাতে থাকবে, সে রাউন্ডটা হারবে।",
      ],
    },
    controls: {
      en: "Only the holder sees the Pass button. Say your answer first, then tap Pass.",
      bn: "পাস বাটনটা শুধু যার হাতে বোমা সেই দেখবে। আগে উত্তরটা বলো, তারপর পাস চাপো।",
    },
    scoring: {
      en: "When the bomb explodes, everyone except the holder gets 50 points. Hearts mode: the holder loses a heart and the last one alive gets 150. Teams mode: everyone on the other team gets 50.",
      bn: "বোমা ফাটলে যার হাতে ছিল সে ছাড়া সবাই ৫০ পয়েন্ট করে পাবে। হার্ট মোডে যার হাতে ছিল সে একটা হার্ট হারাবে, শেষে যে টিকবে সে পাবে ১৫০। টিম মোডে অন্য টিমের সবাই পাবে ৫০ করে।",
    },
    example: {
      en: "Category: “things in a bazaar”. “Fish!” — pass. “Rice!” — pass. Someone freezes… boom.",
      bn: "ক্যাটাগরি: “বাজারের জিনিস”। “মাছ!” — পাস। “চাল!” — পাস। একজন থমকে গেল… বুম।",
    },
    hint: {
      en: "Say the first thing that fits. Thinking is how the bomb catches you.",
      bn: "মাথায় প্রথম যেটা আসে সেটাই বলো। ভাবতে গেলেই বোমা তোমাকে ধরবে।",
    },
  },
  emoji: {
    goal: {
      en: "An emoji puzzle appears for everyone at once. First person to type what it means wins the round.",
      bn: "সবার সামনে একসাথে একটা ইমোজি ধাঁধা আসবে। মানে কী সেটা সবার আগে লিখতে পারলেই রাউন্ড জয়।",
    },
    steps: {
      en: [
        "Look at the emojis and work out the word, phrase or title they spell.",
        "Type your guess and send it as fast as you can.",
        "Wrong guesses cost nothing — just try again, quickly.",
        "The first correct guess ends the round. The host can reveal the answer if everyone is stuck.",
      ],
      bn: [
        "ইমোজিগুলো দেখে বের করো কোন শব্দ, কথা বা নাম বোঝাচ্ছে।",
        "আন্দাজটা লিখে যত তাড়াতাড়ি পারো পাঠিয়ে দাও।",
        "ভুল আন্দাজে কিছু কাটা যাবে না — আবার চেষ্টা করো, ঝটপট।",
        "প্রথম ঠিক আন্দাজেই রাউন্ড শেষ। সবাই আটকে গেলে হোস্ট উত্তরটা দেখিয়ে দিতে পারবে।",
      ],
    },
    controls: {
      en: "Type your guess and tap Guess. Host can tap Reveal to end the round.",
      bn: "আন্দাজটা লিখে “আন্দাজ করো” চাপো। হোস্ট “দেখাও” চেপে রাউন্ড শেষ করতে পারবে।",
    },
    scoring: {
      en: "The first correct guess earns 100 points. Wrong guesses and revealing earn nothing.",
      bn: "প্রথম ঠিক আন্দাজে ১০০ পয়েন্ট। ভুল আন্দাজে বা উত্তর দেখিয়ে দিলে কিছুই পাওয়া যাবে না।",
    },
    example: {
      en: "Tea cup plus rain might mean “cha in the rain” — say the sounds out loud and it clicks.",
      bn: "চায়ের কাপ আর বৃষ্টি মানে হতে পারে “বৃষ্টিতে চা” — শব্দগুলো মুখে বললেই ধরা পড়ে যায়।",
    },
    hint: {
      en: "Sound the emojis out loud, one by one.",
      bn: "ইমোজিগুলো একটা একটা করে মুখে বলে দেখো।",
    },
  },
  justone: {
    goal: {
      en: "Everyone works together: give one-word clues so the guesser can find the secret word in a single guess.",
      bn: "সবাই মিলে খেলা: এক শব্দের ক্লু দাও, যাতে যে আন্দাজ করবে সে একবারেই গোপন শব্দটা ধরে ফেলতে পারে।",
    },
    steps: {
      en: [
        "One person is the guesser and does not see the word. Everyone else does.",
        "Each clue-giver secretly writes exactly one word as their clue. It cannot be the secret word itself.",
        "Duplicate clues cancel out — if two people write the same clue, both copies disappear.",
        "The guesser sees only the surviving clues and makes one guess.",
        "Right or wrong, the round ends there.",
      ],
      bn: [
        "একজন আন্দাজ করবে, সে শব্দটা দেখবে না। বাকি সবাই দেখবে।",
        "ক্লু দেওয়া প্রত্যেকে গোপনে ঠিক এক শব্দের ক্লু লিখবে। গোপন শব্দটাই লেখা যাবে না।",
        "একই ক্লু দুইজন লিখলে দুটোই বাতিল হয়ে যাবে।",
        "যে আন্দাজ করবে সে শুধু বেঁচে যাওয়া ক্লুগুলো দেখে একবার আন্দাজ করবে।",
        "ঠিক হোক বা ভুল, রাউন্ড ওখানেই শেষ।",
      ],
    },
    controls: {
      en: "Clue-givers type one word and lock it. The guesser types one guess.",
      bn: "যে ক্লু দেবে সে একটা শব্দ লিখে লক করবে। যে আন্দাজ করবে সে একটা আন্দাজ লিখবে।",
    },
    scoring: {
      en: "No individual points — this is a team game. A right guess adds 1 to the team score. Chase the team target together.",
      bn: "এখানে কারো আলাদা পয়েন্ট নেই — এটা টিমের খেলা। আন্দাজ ঠিক হলে টিমের স্কোরে ১ যোগ হবে। সবাই মিলে টিমের টার্গেটটা ধরো।",
    },
    example: {
      en: "Word: “monsoon”. Clues “rain”, “rain”, “umbrella” — the two “rain” clues cancel, leaving only “umbrella”.",
      bn: "শব্দ: “বর্ষা”। ক্লু “বৃষ্টি”, “বৃষ্টি”, “ছাতা” — দুইটা “বৃষ্টি” বাতিল, বাকি রইল শুধু “ছাতা”।",
    },
    hint: {
      en: "Pick a clue nobody else will pick. Obvious clues cancel each other.",
      bn: "এমন ক্লু বেছে নাও যেটা আর কেউ নেবে না। সবার মাথায় আসা ক্লুই বাতিল হয়।",
    },
  },
  knowme: {
    goal: {
      en: "Answer a question about yourself, and guess your partner's answer. See how well you really know each other.",
      bn: "নিজের সম্পর্কে একটা প্রশ্নের উত্তর দাও, আর তোমার মানুষটার উত্তরটা আন্দাজ করো। দেখো একে অপরকে আসলে কতটা চেনো।",
    },
    steps: {
      en: [
        "Both of you see the same question, like a favourite food or a dream trip.",
        "Write your own true answer.",
        "Also write what you think your partner will answer.",
        "When both lock in, answers reveal together and matches are checked.",
      ],
      bn: [
        "দুইজনই একই প্রশ্ন দেখবে, যেমন প্রিয় খাবার বা স্বপ্নের ঘোরাঘুরি।",
        "নিজের সত্যি উত্তরটা লেখো।",
        "তোমার মানুষটা কী উত্তর দেবে সেটাও আন্দাজ করে লেখো।",
        "দুইজন লক করলেই উত্তরগুলো একসাথে খুলবে, মিলেছে কিনা দেখা যাবে।",
      ],
    },
    controls: {
      en: "Fill both boxes — your answer and your guess of theirs — then tap Lock.",
      bn: "দুটো ঘরই ভরো — তোমার উত্তর আর ওর উত্তর নিয়ে তোমার আন্দাজ — তারপর লক চাপো।",
    },
    scoring: {
      en: "Each correct guess of your partner's answer earns 100 points, and it counts toward your compatibility score.",
      bn: "তোমার মানুষটার উত্তর ঠিকমতো আন্দাজ করলেই ১০০ পয়েন্ট, আর সেটা তোমাদের মিলের স্কোরেও যোগ হবে।",
    },
    example: {
      en: "Question: “Your comfort food?” You write “khichuri” for you, and guess “biryani” for them.",
      bn: "প্রশ্ন: “তোমার আরামের খাবার?” নিজের জন্য লিখলে “খিচুড়ি”, ওর জন্য আন্দাজ করলে “বিরিয়ানি”।",
    },
    hint: {
      en: "Guess what they would actually say, not what you wish they would.",
      bn: "সে আসলে যা বলবে সেটা আন্দাজ করো, তুমি যা চাও সেটা না।",
    },
  },
  wouldrather: {
    goal: {
      en: "Both of you secretly pick A or B. Match each other to build your streak and compatibility.",
      bn: "দুইজনই গোপনে A বা B বেছে নেবে। মিলে গেলেই স্ট্রিক আর মিলের স্কোর বাড়বে।",
    },
    steps: {
      en: [
        "Read the two options. There is no right answer, only yours.",
        "Each of you taps A or B in secret. Neither can see the other's pick.",
        "When both have picked, the choices reveal together.",
        "Same pick keeps the streak alive. Different picks reset it.",
      ],
      bn: [
        "দুটো অপশন পড়ো। ঠিক উত্তর বলে কিছু নেই, তোমারটাই তোমার।",
        "দুইজনই গোপনে A বা B চাপবে। কেউ কারো বাছাই দেখতে পাবে না।",
        "দুইজন বেছে নিলেই বাছাইগুলো একসাথে খুলবে।",
        "একই বাছাই হলে স্ট্রিক বেঁচে থাকবে। আলাদা হলে স্ট্রিক আবার শূন্য থেকে শুরু।",
      ],
    },
    controls: {
      en: "Tap option A or option B. That is the whole control.",
      bn: "A অপশন বা B অপশনে ট্যাপ করো। ব্যস, এটুকুই।",
    },
    scoring: {
      en: "No points and no winner — there is no wrong pick. Matching picks grow your streak and compatibility %, different picks reset the streak. Every round stays listed on the reveal and results page, so you can see exactly where you matched and where you did not.",
      bn: "এখানে পয়েন্টও নেই, জয়ীও নেই — ভুল বাছাই বলে কিছু নেই। বাছাই মিললে স্ট্রিক আর মিলের % বাড়বে, আলাদা হলে স্ট্রিক আবার শূন্য থেকে শুরু। সব রাউন্ড রিভিল আর রেজাল্ট পেজে লিস্ট হয়ে থাকবে, কোনটায় মিলেছে আর কোনটায় মেলেনি সব দেখতে পাবে।",
    },
    example: {
      en: "“Rainy-day cha at home, or midnight walk?” If you both tap the same one, the streak grows.",
      bn: "“বৃষ্টির দিনে বাসায় চা, নাকি মাঝরাতে হাঁটা?” দুইজন একইটায় ট্যাপ করলেই স্ট্রিক বাড়বে।",
    },
    hint: {
      en: "Pick honestly first, discuss after. The talk is the fun part.",
      bn: "আগে সত্যি মন থেকে বেছে নাও, পরে আলোচনা করো। কথাটাই আসল মজা।",
    },
  },
  whoami: {
    goal: {
      en: "You are secretly a person or character everyone else knows. Ask yes-or-no questions and guess who you are.",
      bn: "তুমি গোপনে একজন মানুষ বা চরিত্র, বাকি সবাই জানে কে। হ্যাঁ/না প্রশ্ন করে আন্দাজ করো তুমি কে।",
    },
    steps: {
      en: [
        "The player whose turn it is does not see their card. Everyone else sees it in secret.",
        "Ask one yes-or-no question at a time, like “Am I real?” Others answer Yes or No.",
        "Use the board of 24 cards to cross out who you are not. Long-press a card to cross it out.",
        "Tap a card to guess it. You get 3 wrong guesses before the round pops and ends.",
        "You can also give up and reveal the card.",
      ],
      bn: [
        "যার পালা সে নিজের কার্ড দেখবে না। বাকিরা গোপনে কার্ডটা দেখবে।",
        "একবারে একটা হ্যাঁ/না প্রশ্ন করো, যেমন “আমি কি আসল মানুষ?” বাকিরা হ্যাঁ বা না বলবে।",
        "২৪টা কার্ডের বোর্ডে যারা তুমি না, তাদের বাদ দাও। কার্ডে লম্বা চাপ দিলেই বাদ হবে।",
        "আন্দাজ করতে কার্ডে ট্যাপ করো। ৩বার ভুল আন্দাজ করলেই রাউন্ড ফেটে শেষ হয়ে যাবে।",
        "চাইলে ছেড়ে দিয়ে কার্ডটা দেখেও নিতে পারো।",
      ],
    },
    controls: {
      en: "Type a question and send it. Tap a board card to guess, long-press to cross out. Others tap Yes or No.",
      bn: "প্রশ্ন লিখে পাঠাও। আন্দাজ করতে বোর্ডের কার্ডে ট্যাপ করো, বাদ দিতে লম্বা চাপ দাও। বাকিরা হ্যাঁ বা না চাপবে।",
    },
    scoring: {
      en: "Guessing your card correctly earns 100 points. Three wrong guesses or giving up earns nothing.",
      bn: "নিজের কার্ড ঠিকমতো আন্দাজ করলে ১০০ পয়েন্ট। ৩বার ভুল আন্দাজ বা ছেড়ে দিলে কিছুই পাওয়া যাবে না।",
    },
    example: {
      en: "“Am I from an anime?” — Yes. “Do I wear a hat?” — Yes. The board shrinks fast with good questions.",
      bn: "“আমি কি অ্যানিমের চরিত্র?” — হ্যাঁ। “আমি কি টুপি পরি?” — হ্যাঁ। ভালো প্রশ্নে বোর্ডটা ঝটপট ছোট হয়ে আসে।",
    },
    hint: {
      en: "Ask wide questions first, narrow ones later.",
      bn: "আগে বড় পরিসরের প্রশ্ন করো, পরে ছোট করে আনো।",
    },
  },
  deeptalk: {
    goal: {
      en: "A deeper question for two. Both answer honestly in private, then read each other's answers together.",
      bn: "দুইজনের জন্য একটু গভীর প্রশ্ন। দুইজনই গোপনে সত্যি উত্তর দেবে, তারপর একসাথে একে অপরের উত্তর পড়বে।",
    },
    steps: {
      en: [
        "Read the question. The first round of the day is the daily question, the same for everyone.",
        "Write your honest answer. Your partner cannot see it yet.",
        "When both answers are locked, they reveal at the same time.",
        "Read, react, and talk about it. Then move to the next round.",
      ],
      bn: [
        "প্রশ্নটা পড়ো। দিনের প্রথম রাউন্ডটা আজকের প্রশ্ন, সবার জন্য একই।",
        "সত্যি উত্তরটা লেখো। তোমার মানুষটা এখনো সেটা দেখতে পাবে না।",
        "দুইজনের উত্তর লক হলেই দুটো একসাথে খুলবে।",
        "পড়ো, মন খুলে কথা বলো। তারপর পরের রাউন্ডে যাও।",
      ],
    },
    controls: {
      en: "Type your answer and tap Lock. Wait for your partner to lock theirs.",
      bn: "উত্তরটা লিখে লক চাপো। তোমার মানুষটার লক করার অপেক্ষা করো।",
    },
    scoring: {
      en: "No points here. This one is just for the conversation.",
      bn: "এখানে কোনো পয়েন্ট নেই। এটা শুধু কথার জন্য।",
    },
    example: {
      en: "“What is one small thing that always fixes your mood?” Both write, both reveal, both learn something.",
      bn: "“কোন ছোট্ট জিনিসটা তোমার মন সবসময় ভালো করে দেয়?” দুইজন লিখবে, দুইজন দেখবে, দুইজনই নতুন কিছু জানবে।",
    },
    hint: {
      en: "Short and true beats long and safe.",
      bn: "লম্বা আর নিরাপদ উত্তরের চেয়ে ছোট আর সত্যি উত্তরই ভালো।",
    },
  },
  "daily-groups": {
    goal: {
      en: "Sixteen words hide 4 groups of 4. Find all 4 groups before you run out of mistakes.",
      bn: "১৬টা শব্দের ভেতরে ৪টা করে ৪টা গ্রুপ লুকিয়ে আছে। ভুল শেষ হওয়ার আগে ৪টা গ্রুপই খুঁজে বের করো।",
    },
    steps: {
      en: [
        "Tap 4 words you think belong to the same hidden group.",
        "Tap Submit. Right group locks in with its colour; wrong guess costs one mistake.",
        "“One away” means 3 of your 4 were right — swap just one word.",
        "You have 4 mistakes total. Find all 4 groups to win; run out and the groups are revealed.",
        "A new board comes every day, the same for everyone.",
      ],
      bn: [
        "একই লুকানো গ্রুপের মনে হয় এমন ৪টা শব্দে ট্যাপ করো।",
        "জমা দাও চাপো। ঠিক গ্রুপ হলে রঙসহ আটকে যাবে; ভুল হলে একটা ভুল খরচ হবে।",
        "“একটা দূরে” মানে ৪টার মধ্যে ৩টা ঠিক ছিল — শুধু একটা শব্দ বদলাও।",
        "মোট ৪টা ভুলের সুযোগ। ৪টা গ্রুপ পেলেই জয়; ভুল শেষ হলে গ্রুপগুলো দেখিয়ে দেওয়া হবে।",
        "প্রতিদিন নতুন বোর্ড আসে, সবার জন্য একই।",
      ],
    },
    controls: {
      en: "Tap words to pick or unpick them. Shuffle rearranges the board, Clear empties your picks, Submit checks 4 words.",
      bn: "শব্দে ট্যাপ করে বেছে নাও বা বাদ দাও। এলোমেলো বাটনে বোর্ডটা ঘুরবে, মুছে দাওতে বাছাই খালি হবে, জমা দাওতে ৪টা শব্দ যাচাই হবে।",
    },
    scoring: {
      en: "No points — you win by finding all 4 groups with mistakes to spare. Finishing it counts toward your daily streak.",
      bn: "পয়েন্ট নেই — ভুল বাকি থাকতেই ৪টা গ্রুপ পেলেই জয়। শেষ করলে সেটা তোমার প্রতিদিনের স্ট্রিকে যোগ হবে।",
    },
    example: {
      en: "“Mango, banana, litchi, jackfruit” could be one group: fruits. But some words fit two groups — that is the trap.",
      bn: "“আম, কলা, লিচু, কাঁঠাল” হতে পারে একটা গ্রুপ: ফল। কিন্তু কিছু শব্দ দুই গ্রুপেই খাটে — সেটাই ফাঁদ।",
    },
    hint: {
      en: "Find the group you are surest about first, and watch for words that fit everywhere.",
      bn: "যে গ্রুপটা নিয়ে সবচেয়ে নিশ্চিত সেটা আগে ধরো, আর সব জায়গায় খাটে এমন শব্দে সাবধান থাকো।",
    },
  },
  "daily-riddle": {
    goal: {
      en: "One riddle a day, with up to 3 clues. Guess it as early as you can for more points.",
      bn: "প্রতিদিন একটা ধাঁধা, সবচেয়ে বেশি ৩টা ক্লু। যত আগে ধরতে পারবে, তত বেশি পয়েন্ট।",
    },
    steps: {
      en: [
        "Read the first clue and type your guess.",
        "Stuck? Open the next clue, up to 3 clues total. Each new clue lowers the points.",
        "Or tap Show choices to pick from 4 answers instead of typing.",
        "Wrong guesses also shave points off, but you can keep trying.",
        "Give up any time to see the answer. A new riddle comes tomorrow.",
      ],
      bn: [
        "প্রথম ক্লুটা পড়ে আন্দাজটা লেখো।",
        "আটকে গেলে পরের ক্লু খোলো, মোট সবচেয়ে বেশি ৩টা ক্লু। নতুন ক্লু খুললেই পয়েন্ট কমবে।",
        "অথবা অপশন দেখাও চেপে লেখার বদলে ৪টা উত্তর থেকে বেছে নাও।",
        "ভুল আন্দাজেও পয়েন্ট একটু কমবে, কিন্তু চেষ্টা চালিয়ে যেতে পারবে।",
        "যেকোনো সময় ছেড়ে দিয়ে উত্তরটা দেখে নিতে পারো। কাল নতুন ধাঁধা আসবে।",
      ],
    },
    controls: {
      en: "Type a guess and tap Guess, tap Next clue for another clue, Show choices for options, or Give up to reveal.",
      bn: "আন্দাজ লিখে “আন্দাজ করো” চাপো, আরেকটা ক্লুর জন্য “পরের ক্লু”, অপশনের জন্য “অপশন দেখাও”, উত্তর দেখতে “ছেড়ে দাও” চাপো।",
    },
    scoring: {
      en: "Solving on clue 1 is worth 100 points, clue 2 is 60, clue 3 is 30. Each wrong guess takes 10 off, never below 10. Giving up earns 0.",
      bn: "১ নম্বর ক্লুতে ধরলে ১০০ পয়েন্ট, ২ নম্বরে ৬০, ৩ নম্বরে ৩০। প্রতিটা ভুল আন্দাজে ১০ করে কমবে, কিন্তু ১০-এর নিচে নামবে না। ছেড়ে দিলে ০।",
    },
    example: {
      en: "Clue 1 is vague, clue 2 narrows it down, clue 3 nearly gives it away — but pays the least.",
      bn: "১ নম্বর ক্লুটা ঝাপসা, ২ নম্বরটা কাছাকাছি নিয়ে যায়, ৩ নম্বরটা প্রায় বলেই দেয় — কিন্তু পয়েন্ট সবচেয়ে কম।",
    },
    hint: {
      en: "Guess once before opening the next clue. It might just click.",
      bn: "পরের ক্লু খোলার আগে একবার আন্দাজ করে দেখো। হুট করে মিলে যেতেও পারে।",
    },
  },
  "daily-quiz": {
    goal: {
      en: "Ten questions a day — 3 about Bangladesh, 7 from around the world. Same set for everyone today.",
      bn: "প্রতিদিন ১০টা প্রশ্ন — ৩টা বাংলাদেশ নিয়ে, ৭টা সারা বিশ্ব নিয়ে। আজ সবার জন্য একই সেট।",
    },
    steps: {
      en: [
        "Read the question and tap one of the 4 options.",
        "You see right away if you were right, and what the correct answer was.",
        "Tap Next and keep going through all 10 questions.",
        "A 15-second timer runs by default for pace — time up counts as wrong. Turn it off in Make it yours if you want it chill.",
        "At the end you get your score out of 10 and a review of every answer.",
      ],
      bn: [
        "প্রশ্নটা পড়ে ৪টা অপশনের একটায় ট্যাপ করো।",
        "সাথে সাথেই দেখবে ঠিক হলো কিনা, আর সঠিক উত্তরটা কী ছিল।",
        "পরেরটা চেপে ১০টা প্রশ্নই শেষ করো।",
        "গতির জন্য ১৫ সেকেন্ডের টাইমার ডিফল্টে চালু থাকে — সময় শেষ মানেই ভুল। আরামে খেলতে চাইলে নিজের মতো সাজাও থেকে বন্ধ করো।",
        "শেষে ১০-এর মধ্যে তোমার স্কোর আর সব উত্তরের হিসাব দেখতে পাবে।",
      ],
    },
    controls: {
      en: "Tap an option to answer, Next to move on. Keys 1–4 also answer. Make it yours changes the timer (off, 10, 15 or 30 seconds).",
      bn: "উত্তর দিতে অপশনে ট্যাপ করো, এগোতে পরেরটা চাপো। কিবোর্ডে ১–৪ চাপলেও উত্তর হবে। নিজের মতো সাজাও থেকে টাইমার বদলানো যাবে (বন্ধ, ১০, ১৫ বা ৩০ সেকেন্ড)।",
    },
    scoring: {
      en: "One point per correct answer, so your score is out of 10. Finishing counts toward your daily streak.",
      bn: "প্রতিটা ঠিক উত্তরে এক পয়েন্ট, তাই স্কোর হবে ১০-এর মধ্যে। শেষ করলে প্রতিদিনের স্ট্রিকে যোগ হবে।",
    },
    example: {
      en: "A Bangladesh question, then a world one, then a sports one — no two days feel the same.",
      bn: "একটা বাংলাদেশের প্রশ্ন, তারপর বিশ্বের, তারপর খেলার — কোনো দুই দিন একরকম লাগবে না।",
    },
    hint: {
      en: "Your first instinct is usually right. Do not talk yourself out of it.",
      bn: "প্রথমে মাথায় যেটা আসে সেটাই সাধারণত ঠিক। নিজেকে বুঝিয়ে বদলে ফেলো না।",
    },
  },
  wyr: {
    goal: {
      en: "Pick a side in a “would you rather” and see how everyone else voted. No right answers here.",
      bn: "“কোনটা বেছে নেবে”-তে একটা পক্ষ নাও, দেখো বাকিরা কী ভোট দিয়েছে। এখানে ঠিক উত্তর বলে কিছু নেই।",
    },
    steps: {
      en: [
        "Read the two options, A and B.",
        "Tap the one you would honestly pick.",
        "The vote split appears, from real votes only — never made-up numbers.",
        "Tap Next one for a fresh question, or Skip if neither side is for you.",
      ],
      bn: [
        "A আর B, দুটো অপশন পড়ো।",
        "সত্যি যেটা বেছে নেবে সেটায় ট্যাপ করো।",
        "ভোটের ভাগটা দেখাবে, শুধু আসল ভোট থেকেই — বানানো সংখ্যা কখনো না।",
        "নতুন প্রশ্নের জন্য পরেরটা চাপো, কোনোটাই পছন্দ না হলে স্কিপ করো।",
      ],
    },
    controls: {
      en: "Tap A or B to vote, then Next one. Skip moves on without voting.",
      bn: "ভোট দিতে A বা B চাপো, তারপর পরেরটা। স্কিপ করলে ভোট ছাড়াই এগিয়ে যাবে।",
    },
    scoring: {
      en: "No score. The percentages just show how the votes split between the two sides.",
      bn: "স্কোর নেই। শতকরা হিসাবটা শুধু দেখায় ভোট দুই পক্ষে কীভাবে ভাগ হয়েছে।",
    },
    example: {
      en: "“Always early, or always 10 minutes late?” You pick one, then see if you are with the crowd or alone.",
      bn: "“সবসময় আগে, নাকি সবসময় ১০ মিনিট দেরি?” একটা বেছে নাও, তারপর দেখো তুমি ভিড়ের সাথে নাকি একা।",
    },
    hint: {
      en: "Pick before you peek at the split — that is the honest vote.",
      bn: "ভাগটা দেখার আগেই বেছে নাও — সেটাই সত্যি ভোট।",
    },
  },
  "higher-lower": {
    goal: {
      en: "One number is shown, the next is hidden. Guess if it is higher or lower and keep your run alive.",
      bn: "একটা সংখ্যা আসবে, পরেরটা লুকানো। সেটা বেশি নাকি কম আন্দাজ করো, স্ট্রিকটা বাঁচিয়ে রাখো।",
    },
    steps: {
      en: [
        "Look at the first card — its number is shown.",
        "The second card is the same kind of thing, but its number is hidden.",
        "Tap Higher or Lower for the hidden number.",
        "Right? The hidden card becomes the new starting card and a fresh challenger appears.",
        "Wrong? The run ends. See how long a streak you can build.",
      ],
      bn: [
        "প্রথম কার্ডটা দেখো — ওটার সংখ্যা দেখানো আছে।",
        "দ্বিতীয় কার্ডটা একই ধরনের জিনিস, কিন্তু ওটার সংখ্যা লুকানো।",
        "লুকানো সংখ্যাটার জন্য বেশি বা কম চাপো।",
        "ঠিক হলে লুকানো কার্ডটাই নতুন শুরুর কার্ড হবে, নতুন একজন প্রতিদ্বন্দ্বী আসবে।",
        "ভুল হলে স্ট্রিক শেষ। দেখো কত লম্বা স্ট্রিক বানাতে পারো।",
      ],
    },
    controls: {
      en: "Tap Higher or Lower, then Keep going after a correct guess.",
      bn: "বেশি বা কম চাপো, ঠিক হলে চালিয়ে যাও চাপো।",
    },
    scoring: {
      en: "Each correct guess adds 1 to your run. One wrong guess ends it, and your best run is saved.",
      bn: "প্রতিটা ঠিক আন্দাজে স্ট্রিকে ১ যোগ হবে। একটা ভুলেই শেষ, আর তোমার সেরা স্ট্রিকটা সেভ থাকবে।",
    },
    example: {
      en: "First card shows a river's length. Is the hidden river longer or shorter? Trust your gut.",
      bn: "প্রথম কার্ডে একটা নদীর লম্বা দেখাচ্ছে। লুকানো নদীটা কি আরও লম্বা, নাকি ছোট? মনের কথাই শোনো।",
    },
    hint: {
      en: "Extreme numbers are your friend — almost everything is on one side of them.",
      bn: "খুব বড় বা খুব ছোট সংখ্যা তোমার বন্ধু — প্রায় সবই ওগুলোর এক পাশে পড়ে।",
    },
  },
  "block-yard": {
    goal: {
      en: "Fit block pieces onto an 8×8 board. Fill a full row or column to clear it and make room.",
      bn: "৮×৮ বোর্ডে ব্লক বসাও। পুরো সারি বা কলাম ভরলেই সেটা মুছে যাবে, জায়গা খালি হবে।",
    },
    steps: {
      en: [
        "You get 3 pieces at a time in the tray below the board.",
        "Tap a piece, then tap the board cell where its top-left corner should go.",
        "Pieces cannot overlap filled cells or hang off the board.",
        "Use all 3 pieces and a fresh set of 3 arrives.",
        "The game ends when none of your remaining pieces fits anywhere.",
      ],
      bn: [
        "বোর্ডের নিচের ট্রেতে একবারে ৩টা ব্লক পাবে।",
        "একটা ব্লকে ট্যাপ করো, তারপর বোর্ডের যে ঘরে ওটার ওপরের-বামের কোণা বসবে সেখানে ট্যাপ করো।",
        "ভরা ঘরের ওপর ব্লক বসবে না, বোর্ডের বাইরেও ঝুলতে পারবে না।",
        "৩টা ব্লকই ব্যবহার করলে নতুন ৩টা আসবে।",
        "বাকি ব্লকগুলোর কোনোটাই কোথাও না বসলে খেলা শেষ।",
      ],
    },
    controls: {
      en: "Tap a tray piece, then a board cell. On a keyboard, keys 1–3 pick a piece and arrows plus Enter place it.",
      bn: "ট্রের ব্লকে ট্যাপ করো, তারপর বোর্ডের ঘরে। কিবোর্ডে ১–৩ চাপলে ব্লক বেছে নেবে, অ্যারো আর এন্টারে বসাবে।",
    },
    scoring: {
      en: "Placing a piece scores 1 point per cell. Clearing a line adds 10, and clearing several lines at once adds 10 extra for each extra line.",
      bn: "ব্লক বসালে প্রতি ঘরে ১ পয়েন্ট। একটা লাইন মুছলে আরও ১০, আর একসাথে কয়েকটা লাইন মুছলে প্রতিটা বাড়তি লাইনে আরও ১০ করে।",
    },
    example: {
      en: "A 2×2 square fills the last gap in two rows at once — both rows clear together for a bonus.",
      bn: "একটা ২×২ বর্গ দুই সারির শেষ ফাঁক একসাথে ভরে দিল — দুই সারিই একসাথে মুছে বোনাস মিলল।",
    },
    hint: {
      en: "Keep one corner tidy. Messy boards die young.",
      bn: "একটা কোণা গুছিয়ে রাখো। এলোমেলো বোর্ড তাড়াতাড়ি মরে।",
    },
  },
  snake: {
    goal: {
      en: "Guide the snake to the food, grow longer with every bite, and do not hit the wall or yourself.",
      bn: "সাপটাকে খাবারের দিকে নিয়ে যাও, প্রতি কামড়ে লম্বা হও, দেয়ালে বা নিজের গায়ে ধাক্কা খেও না।",
    },
    steps: {
      en: [
        "Tap Start and the snake starts moving on its own.",
        "Steer it toward the food. Eating makes the snake longer.",
        "The snake speeds up a little after every 4 foods.",
        "Hitting a wall or your own body ends the game.",
        "You cannot reverse straight back into your own neck.",
      ],
      bn: [
        "শুরু করো চাপলেই সাপটা নিজে নিজে চলতে শুরু করবে।",
        "খাবারের দিকে ঘোরাও। খেলেই সাপটা লম্বা হবে।",
        "প্রতি ৪টা খাবারের পর সাপটা একটু করে দ্রুত হবে।",
        "দেয়ালে বা নিজের শরীরে ধাক্কা খেলেই খেলা শেষ।",
        "সোজা উল্টো দিকে নিজের ঘাড়ে ঢোকা যাবে না।",
      ],
    },
    controls: {
      en: "Swipe on the board, tap the direction pad, or use arrow keys. Space or the Pause button pauses.",
      bn: "বোর্ডে সোয়াইপ করো, দিকের প্যাডে ট্যাপ করো, বা অ্যারো কি ব্যবহার করো। স্পেস বা থামাও বাটনে থামবে।",
    },
    scoring: {
      en: "Each food is worth 10 points. Your best score is saved.",
      bn: "প্রতিটা খাবারে ১০ পয়েন্ট। তোমার সেরা স্কোরটা সেভ থাকবে।",
    },
    example: {
      en: "Food near the wall is tempting, but one wrong turn there and the run is over.",
      bn: "দেয়ালের কাছের খাবার লোভনীয়, কিন্তু ওখানে একটা ভুল মোড় মানেই খেলা শেষ।",
    },
    hint: {
      en: "Plan your escape route before you dive for the food.",
      bn: "খাবারের দিকে ঝাঁপ দেওয়ার আগে বের হওয়ার পথটা ভেবে নাও।",
    },
  },
  merge: {
    goal: {
      en: "Slide numbered tiles on a 4×4 board. Same numbers merge into double — reach 2048.",
      bn: "৪×৪ বোর্ডে সংখ্যার টাইল সরাও। একই সংখ্যা মিললে দ্বিগুণ হবে — ২০৪৮-এ পৌঁছাও।",
    },
    steps: {
      en: [
        "Slide all tiles up, down, left or right in one move.",
        "When two tiles with the same number collide, they merge into one tile worth double.",
        "After every move that changes the board, a new 2 (sometimes a 4) appears in an empty cell.",
        "Make a 2048 tile to win — then keep going for a bigger score if you like.",
        "The game ends when the board is full and no two neighbours match.",
      ],
      bn: [
        "এক চালে সব টাইল ওপরে, নিচে, বামে বা ডানে সরাও।",
        "একই সংখ্যার দুটো টাইল ধাক্কা খেলে মিলে দ্বিগুণ মানের একটা টাইল হবে।",
        "বোর্ড বদলানো প্রতিটা চালের পর খালি ঘরে নতুন একটা ২ (মাঝে মাঝে ৪) আসবে।",
        "২০৪৮-এর টাইল বানালেই জয় — চাইলে আরও বড় স্কোরের জন্য চালিয়ে যাও।",
        "বোর্ড ভরে গেলে আর পাশাপাশি কোনো দুটো না মিললে খেলা শেষ।",
      ],
    },
    controls: {
      en: "Swipe on the board, tap the direction pad, or use arrow keys.",
      bn: "বোর্ডে সোয়াইপ করো, দিকের প্যাডে ট্যাপ করো, বা অ্যারো কি ব্যবহার করো।",
    },
    scoring: {
      en: "Every merge adds the new tile's value to your score — merging two 8s into 16 scores 16. Best score is saved.",
      bn: "প্রতিটা মিলনে নতুন টাইলের মানটাই স্কোরে যোগ হবে — দুটো ৮ মিলে ১৬ হলে ১৬ পয়েন্ট। সেরা স্কোর সেভ থাকবে।",
    },
    example: {
      en: "Two 2s make a 4, two 4s make an 8 — keep your biggest tile parked in one corner.",
      bn: "দুটো ২ মিলে ৪, দুটো ৪ মিলে ৮ — সবচেয়ে বড় টাইলটা এক কোণায় বসিয়ে রাখো।",
    },
    hint: {
      en: "Pick a corner for your biggest tile and defend it.",
      bn: "সবচেয়ে বড় টাইলের জন্য একটা কোণা বেছে নাও, সেটাই আগলে রাখো।",
    },
  },
  memory: {
    goal: {
      en: "Sixteen cards hide 8 pairs. Flip two at a time and find every pair in as few moves as you can.",
      bn: "১৬টা কার্ডের ভেতরে ৮ জোড়া লুকিয়ে আছে। একবারে দুটো করে উল্টে যত কম চালে পারো সব জোড়া খুঁজে বের করো।",
    },
    steps: {
      en: [
        "Tap a card to flip it over and see its symbol.",
        "Tap a second card. If the symbols match, the pair stays face up.",
        "If they do not match, both flip back — remember where they were.",
        "Keep going until all 8 pairs are found.",
      ],
      bn: [
        "কার্ডে ট্যাপ করে উল্টে দেখো ওটায় কী চিহ্ন আছে।",
        "দ্বিতীয় কার্ডে ট্যাপ করো। চিহ্ন মিললে জোড়াটা খোলাই থাকবে।",
        "না মিললে দুটোই আবার উল্টে যাবে — কোথায় ছিল মনে রাখো।",
        "৮ জোড়াই না পাওয়া পর্যন্ত চালিয়ে যাও।",
      ],
    },
    controls: {
      en: "Tap cards to flip them. New game reshuffles a fresh board.",
      bn: "কার্ডে ট্যাপ করে উল্টাও। নতুন খেলা চাপলে নতুন বোর্ড এলোমেলো হয়ে আসবে।",
    },
    scoring: {
      en: "No points — your score is your moves and time. Fewer moves is better, and your best is saved.",
      bn: "পয়েন্ট নেই — তোমার স্কোর হলো চালের সংখ্যা আর সময়। যত কম চাল, তত ভালো, আর সেরাটা সেভ থাকবে।",
    },
    example: {
      en: "You flip a star at the top left. Later its twin appears bottom right — if you remembered, that pair is yours.",
      bn: "ওপরের বামে একটা তারা উল্টালে। পরে নিচের ডানে ওটার জোড়া এল — মনে থাকলেই জোড়াটা তোমার।",
    },
    hint: {
      en: "Say positions in your head: “star, top left”. It sticks better.",
      bn: "মনে মনে জায়গাটা বলো: “তারা, ওপরের বামে”। এতে বেশি মনে থাকে।",
    },
  },
  "impostor-bots": {
    goal: {
      en: "You and 5 bots share a secret word. One of you is faking and does not know it.",
      bn: "তুমি আর ৫ বট একটা গোপন শব্দ ভাগ করে নেবে। একজন ফাঁকি দিচ্ছে, সে শব্দটা জানে না।",
    },
    steps: {
      en: [
        "See your card: the word, or that you are the impostor (you only get the category).",
        "Pick your clue from 4 options. Too vague looks fake; too specific helps the impostor.",
        "Read every bot's clue. The impostor's clue is usually the vaguest one.",
        "Vote for who is faking. Bots vote too, judging the clues.",
        "The impostor is caught only with strictly the most votes. A tie at the top means escape.",
      ],
      bn: [
        "তোমার কার্ড দেখো: শব্দটা, অথবা তুমিই ফাঁকিবাজ (তুমি শুধু বিষয়টা পাবে)।",
        "৪টা অপশন থেকে তোমার ক্লু বেছে নাও। বেশি ঘোলাটে হলে ফাঁকিবাজ মনে হবে; বেশি স্পষ্ট হলে ফাঁকিবাজ সুবিধা পাবে।",
        "সব বটের ক্লু পড়ো। ফাঁকিবাজের ক্লু সাধারণত সবচেয়ে ঘোলাটে হয়।",
        "কে ফাঁকি দিচ্ছে ভোট দাও। বটরাও ক্লু দেখে ভোট দেবে।",
        "ফাঁকিবাজ ধরা পড়বে শুধু একাই সবচেয়ে বেশি ভোট পেলে। ওপরে টাই হলে পালিয়ে যাবে।",
      ],
    },
    controls: {
      en: "Tap Start, pick a clue, then tap Vote beside a bot. Make it yours sets bot sharpness.",
      bn: "শুরু চাপো, ক্লু বেছে নাও, তারপর বটের পাশে ভোট চাপো। নিজের মতো সাজাও থেকে বট কত চালাক সেটা ঠিক করা যাবে।",
    },
    scoring: {
      en: "No points, just the win. Rounds won are saved on this phone.",
      bn: "পয়েন্ট নেই, শুধু জয়টাই। জেতা রাউন্ড এই ফোনে সেভ থাকে।",
    },
    example: {
      en: "The word is biryani. Real clues mention Friday and aloo. The faker says “everyone loves it” — that smells fake.",
      bn: "শব্দটা বিরিয়ানি। আসল ক্লুতে শুক্রবার আর আলুর কথা আসে। ফাঁকিবাজ বলে “সবাই পছন্দ করে” — সেটাই সন্দেহজনক।",
    },
    hint: {
      en: "As impostor, pick the clue that could fit half the category. As honest, be specific but not obvious.",
      bn: "ফাঁকিবাজ হলে এমন ক্লু নাও যেটা বিষয়ের অর্ধেকে খাটে। সৎ হলে স্পষ্ট হও, কিন্তু একদম সরাসরি না।",
    },
  },
  "daily-word": {
    goal: {
      en: "Guess today's word in 6 tries. Bangla words are 3 akshara; English words are 5 letters.",
      bn: "৬ চেষ্টায় আজকের শব্দটা ধরো। বাংলা শব্দ ৩ অক্ষরের; ইংরেজি শব্দ ৫ অক্ষরের।",
    },
    steps: {
      en: [
        "Type a guess and tap Guess. Any word of the right length counts.",
        "Green means right tile, right spot. Yellow means in the word, wrong spot.",
        "Grey means not in the word at all.",
        "Use the colours to narrow it down. A new word comes every day.",
      ],
      bn: [
        "আন্দাজ লিখে আন্দাজ করো চাপো। ঠিক দৈর্ঘ্যের যেকোনো শব্দই চলবে।",
        "সবুজ মানে ঠিক অক্ষর, ঠিক জায়গায়। হলুদ মানে শব্দে আছে, জায়গা ভুল।",
        "ধূসর মানে শব্দে একদমই নেই।",
        "রঙ দেখে আস্তে আস্তে কাছাকাছি যাও। প্রতিদিন নতুন শব্দ আসে।",
      ],
    },
    controls: {
      en: "Type the word and tap Guess, or press Enter. Make it yours can give 8 tries.",
      bn: "শব্দটা লিখে আন্দাজ করো চাপো, বা এন্টার দাও। নিজের মতো সাজাও থেকে ৮ চেষ্টা নেওয়া যাবে।",
    },
    scoring: {
      en: "Fewer tries is better. The share card shows only coloured squares, never the word.",
      bn: "কম চেষ্টায় ধরতে পারলেই ভালো। শেয়ার কার্ডে শুধু রঙিন বর্গ দেখাবে, শব্দটা না।",
    },
    example: {
      en: "Guess কলম and only ক turns green: the word starts with ক, but ল and ম are not in it.",
      bn: "কলম আন্দাজ করে শুধু ক সবুজ হলে: শব্দটা ক দিয়ে শুরু, কিন্তু ল আর ম এতে নেই।",
    },
    hint: {
      en: "First guess with common letters, then reuse every green and yellow.",
      bn: "প্রথমে সাধারণ অক্ষর দিয়ে আন্দাজ করো, তারপর সব সবুজ আর হলুদ আবার ব্যবহার করো।",
    },
  },
  custom: {
    goal: {
      en: "Make your own riddles and quiz questions, saved only on this phone.",
      bn: "নিজের ধাঁধা আর কুইজ প্রশ্ন বানাও, শুধু এই ফোনেই সেভ থাকবে।",
    },
    steps: {
      en: [
        "Write a riddle clue and its answer, then Save riddle.",
        "Or write a quiz question with the correct answer and 3 wrong options.",
        "Tap Play on anything in your list and hand the phone to a friend.",
        "Tap ✕ to delete one. Nothing leaves this phone.",
      ],
      bn: [
        "ধাঁধার ক্লু আর উত্তর লিখে ধাঁধা সেভ করো চাপো।",
        "অথবা কুইজ প্রশ্ন লেখো, সঠিক উত্তর আর ৩টা ভুল অপশনসহ।",
        "তালিকার যেকোনোটায় খেলো চেপে ফোনটা বন্ধুর হাতে দাও।",
        "মুছতে ✕ চাপো। কিছুই এই ফোনের বাইরে যায় না।",
      ],
    },
    controls: {
      en: "Type in the boxes and tap Save. Play and ✕ sit beside each saved item.",
      bn: "বাক্সে লিখে সেভ চাপো। প্রতিটা সেভ করা জিনিসের পাশে খেলো আর ✕ আছে।",
    },
    scoring: {
      en: "No score. This is for inside jokes and family questions.",
      bn: "স্কোর নেই। এটা ভেতরের মজা আর পরিবারের প্রশ্নের জন্য।",
    },
    example: {
      en: "“Who finishes the biryani first?” with your cousin as the correct answer.",
      bn: "“বিরিয়ানি সবার আগে শেষ করে কে?” সঠিক উত্তরে তোমার কাজিন।",
    },
    hint: {
      en: "Wrong options that sound almost right make the best quiz questions.",
      bn: "প্রায় ঠিক মনে হয় এমন ভুল অপশনই সেরা কুইজ প্রশ্ন বানায়।",
    },
  },
};


// wave 3 help: async couples + pack codes
HELP.pair = {
  goal: {
    en: "One question a day for the two of you. Answer whenever you like — the answers open only when both of you have locked yours.",
    bn: "তোমাদের দুইজনের জন্য প্রতিদিন একটা প্রশ্ন। যখন খুশি উত্তর দাও — দুইজনই লক করলেই উত্তরগুলো খুলবে।",
  },
  steps: {
    en: [
      "One of you makes a pair code and tells it to the other. No link, no signup, no same-time room.",
      "Each day a new Know Me / Deep Talk style question appears for your pair.",
      "Write your answer and, if you like, guess their answer. Then lock it.",
      "Your answer is stored privately on your side only. Your person sees that you answered, never what you wrote.",
      "When both are locked, each phone publishes its own answer and the reveal opens. A lock hash proves nobody changed their answer after seeing the other's.",
      "Reveal on back-to-back days to grow your pair streak. Unpair ends it for both.",
    ],
    bn: [
      "একজন পেয়ার কোড বানিয়ে অন্যজনকে বলো। লিংক নাই, সাইনআপ নাই, একই সময়ে রুমে থাকাও লাগবে না।",
      "প্রতিদিন তোমাদের পেয়ারের জন্য Know Me / Deep Talk ধরনের একটা নতুন প্রশ্ন আসবে।",
      "তোমার উত্তর লেখো, চাইলে ওর উত্তরটাও আন্দাজ করো। তারপর লক করে দাও।",
      "তোমার উত্তর শুধু তোমার দিকেই গোপনে থাকে। ও দেখবে তুমি উত্তর দিছো, কিন্তু কী লিখছো সেটা না।",
      "দুইজনই লক করলে প্রতিটা ফোন নিজের উত্তরটা প্রকাশ করে আর রিভিল খোলে। লকের হ্যাশ প্রমাণ করে কেউ অন্যেরটা দেখে নিজেরটা বদলায় নাই।",
      "পরপর দিন রিভিল করলে পেয়ার স্ট্রিক বাড়বে। পেয়ার ভাঙলে দুইজনের জন্যই শেষ।",
    ],
  },
  controls: {
    en: "Type your answer and guess, tap Lock. Come back any time to check if the reveal is ready.",
    bn: "উত্তর আর আন্দাজ লিখে লক চাপো। রিভিল রেডি কিনা দেখতে যেকোনো সময় ফিরে এসো।",
  },
  scoring: {
    en: "No points, just the streak: reveal today and tomorrow and it grows. Miss a day and it restarts.",
    bn: "পয়েন্ট নাই, শুধু স্ট্রিক: আজ আর কাল রিভিল করলে বাড়বে। একদিন মিস করলেই আবার শুরু।",
  },
  example: {
    en: "Morning: you lock your answer before class. Evening: your person locks theirs after work. Both phones open the reveal — nobody had to be online together.",
    bn: "সকালে ক্লাসের আগে তুমি উত্তর লক করলে। সন্ধ্যায় কাজ শেষে তোমার মানুষটা লক করল। দুই ফোনেই রিভিল খুলল — একসাথে অনলাইন থাকাই লাগল না।",
  },
  hint: {
    en: "Only give the pair code to your person. The code is the ticket, like a room code.",
    bn: "পেয়ার কোডটা শুধু তোমার মানুষটাকেই দিও। রুম কোডের মতোই, কোডটাই টিকিট।",
  },
};
HELP.pack = {
  goal: {
    en: "Turn your own custom prompts into a short code, so friends can load the same pack into their setup.",
    bn: "তোমার নিজের কাস্টম প্রম্পটগুলোকে একটা ছোট কোড বানাও, যাতে বন্ধুরা একই প্যাক নিজেদের সেটআপে লোড করতে পারে।",
  },
  steps: {
    en: [
      "In a game's setup, write your custom prompts, one per line.",
      "Tap Share my prompts as a pack. You get a 6-digit pack code, no link.",
      "Friends type the code on the home screen or in that game's setup.",
      "The prompts load into their setup, ready to play. Packs live for 30 days.",
    ],
    bn: [
      "একটা গেমের সেটআপে তোমার কাস্টম প্রম্পটগুলো লেখো, এক লাইনে একটা।",
      "প্যাক হিসেবে শেয়ার চাপো। ৬ ডিজিটের প্যাক কোড পাবে, লিংক নেই।",
      "বন্ধুরা হোম স্ক্রিনে বা ওই গেমের সেটআপে কোডটা লিখবে।",
      "প্রম্পটগুলো ওদের সেটআপে লোড হয়ে যাবে, খেলার জন্য রেডি। প্যাক ৩০ দিন থাকে।",
    ],
  },
  controls: {
    en: "Share from setup, load by typing the code. A pack only loads into its own game.",
    bn: "সেটআপ থেকে শেয়ার করো, কোড লিখে লোড করো। প্যাক শুধু নিজের গেমেই লোড হয়।",
  },
  scoring: {
    en: "No points for packs. The prompts just replace the built-in cards for that game.",
    bn: "প্যাকের কোনো পয়েন্ট নাই। প্রম্পটগুলো ওই গেমের বিল্ট-ইন কার্ডের জায়গা নেয়।",
  },
  example: {
    en: "You write 20 cousin-inside-joke prompts for Caption Clash, share the code in the family group, and everyone plays your pack at the next adda.",
    bn: "Caption Clash-এর জন্য কাজিনদের ভেতরের মজা নিয়ে ২০টা প্রম্পট লিখলে, ফ্যামিলি গ্রুপে কোডটা দিলে, পরের আড্ডায় সবাই তোমার প্যাকটাই খেলল।",
  },
  hint: {
    en: "Anyone with the code can read the pack, so keep personal details out of the prompts.",
    bn: "কোড যার কাছে থাকবে সে প্যাকটা পড়তে পারবে, তাই প্রম্পটে ব্যক্তিগত কিছু রেখো না।",
  },
};

HELP.redgreen = {
  goal: {
    en: "A scenario appears. Is it a red flag or a green flag? Vote in secret, then see how the room split.",
    bn: "একটা ঘটনা আসবে। এটা রেড ফ্ল্যাগ নাকি গ্রিন ফ্ল্যাগ? গোপনে ভোট দাও, তারপর দেখো সবাই কীভাবে ভাগ হলো।",
  },
  steps: {
    en: [
      "Read the scenario and tap Red flag or Green flag. Nobody sees your vote yet.",
      "When everyone has voted, the split opens: how many red, how many green, who picked what.",
      "Talk it out. The fun is defending your flag, especially when you are the only one.",
      "Friends and family decks stay clean. Partner decks are Dating, or Flirty if you both pick it.",
    ],
    bn: [
      "ঘটনাটা পড়ে রেড ফ্ল্যাগ বা গ্রিন ফ্ল্যাগ চাপো। তোমার ভোট এখনো কেউ দেখবে না।",
      "সবার ভোট হয়ে গেলে ভাগটা খুলবে: কয়টা রেড, কয়টা গ্রিন, কে কোনটা বেছেছে।",
      "আড্ডায় বোঝাও। নিজের ফ্ল্যাগের পক্ষে কথা বলাটাই মজা, বিশেষ করে তুমি একা হলে।",
      "বন্ধু আর পরিবারের ডেক পরিষ্কার থাকে। পার্টনারের ডেক ডেটিং, কিংবা দুইজনই চাইলে ফ্লার্টি।",
    ],
  },
  controls: {
    en: "Tap one flag to lock it. On one phone, pass it around. The host taps Done talking after the reveal.",
    bn: "একটা ফ্ল্যাগ চেপে লক করো। এক ফোনে হাতে হাতে ঘোরাও। রিভিলের পর হোস্ট 'কথা শেষ' চাপবে।",
  },
  scoring: {
    en: "Friends: the strict majority side gets 50 points each, a tie pays nobody — the room judged it, so points are fair. Partner: no points, because two people have no majority. Same flag builds your match % and streak instead.",
    bn: "বন্ধুদের খেলায়: সংখ্যাগরিষ্ঠ পক্ষের সবাই ৫০ পয়েন্ট করে পাবে, টাই হলে কেউ পাবে না — ঘরই বিচার করেছে, তাই পয়েন্টটা ন্যায্য। পার্টনারের খেলায় পয়েন্ট নেই, কারণ দুইজনের সংখ্যাগরিষ্ঠ হয় না। একই ফ্ল্যাগ হলে মিলের % আর স্ট্রিক বাড়বে।",
  },
  example: {
    en: "“They cancel plans but send biryani.” Three green, one red. The red voter now has to defend that in the adda.",
    bn: "“প্ল্যান বাতিল করে, কিন্তু বিরিয়ানি পাঠায়।” তিনটা গ্রিন, একটা রেড। রেড দেওয়া জনকে এখন আড্ডায় সেটা বোঝাতে হবে।",
  },
  hint: {
    en: "Vote what you honestly think, not what the room will pick. The split is the game.",
    bn: "ঘর কী বাছবে সেটা না ভেবে, সত্যি যা মনে হয় তাই ভোট দাও। ভাগটাই খেলা।",
  },
  extra: {
    en: "Host can turn the reveal talk time off, set an answer timer, or use your own scenarios, one per line.",
    bn: "হোস্ট রিভিলের কথা বলার সময় বন্ধ করতে পারে, উত্তর দেওয়ার টাইমার সেট করতে পারে, কিংবা নিজের ঘটনা দিতে পারে, এক লাইনে একটা।",
  },
};
HELP.mindmatch = {
  goal: {
    en: "A category appears. On zero, both of you say one word from it. Same word means your minds match.",
    bn: "একটা ক্যাটাগরি আসবে। শূন্য গুনলেই দুইজন সেই ক্যাটাগরির একটা শব্দ বলবে। একই শব্দ মানেই মনের মিল।",
  },
  steps: {
    en: [
      "Read the category and think of one word. Do not say it yet.",
      "Count down together. On zero, say your word out loud at the same time.",
      "One phone: tap Matched or Missed honestly after you both shout.",
      "Separate phones: type the word you would say and lock it. The match is judged for you.",
    ],
    bn: [
      "ক্যাটাগরিটা পড়ে একটা শব্দ ভাবো। এখনই বলো না।",
      "একসাথে উল্টা গুনো। শূন্যে দুইজন একই সময়ে শব্দটা মুখে বলো।",
      "এক ফোনে: দুইজন বলার পর সত্যি করে 'মিলে গেছে' বা 'মিলল না' চাপো।",
      "আলাদা ফোনে: যে শব্দটা বলতে সেটা লিখে লক করো। মিলটা বিচার হয়ে যাবে।",
    ],
  },
  controls: {
    en: "Separate phones type and lock. One phone shouts, then taps the judge buttons.",
    bn: "আলাদা ফোনে লিখে লক করো। এক ফোনে মুখে বলে বিচারের বাটন চাপো।",
  },
  scoring: {
    en: "No points. Nobody is right or wrong here, so match % and your streak are the result.",
    bn: "পয়েন্ট নেই। এখানে কেউ ঠিক বা ভুল না, তাই মিলের % আর স্ট্রিকই রেজাল্ট।",
  },
  example: {
    en: "Category: a street food. Three, two, one… both shout “fuchka”. That is a match.",
    bn: "ক্যাটাগরি: স্ট্রিট ফুড। তিন, দুই, এক… দুইজনই বললে “ফুচকা”। মিলে গেছে!",
  },
  hint: {
    en: "Pick the first word that comes to mind. Your partner probably thought of the same obvious one.",
    bn: "মাথায় প্রথম যে শব্দটা আসে সেটাই নাও। পার্টনারও হয়তো ওই সহজটাই ভেবেছে।",
  },
  extra: {
    en: "Pick a category — food, BD life, home, feelings, fun — or mix them. Countdown can be 3 or 5 seconds. Your own categories work too, one per line.",
    bn: "ক্যাটাগরি বেছে নাও — খাবার, বাংলাদেশের জীবন, বাসা, অনুভূতি, মজা — কিংবা সব মিক্স। কাউন্টডাউন ৩ বা ৫ সেকেন্ড হতে পারে। নিজের ক্যাটাগরিও দেওয়া যায়, এক লাইনে একটা।",
  },
};


// wave 1 depth notes, shown under the steps
const EXTRA = {
  faking: { en: "New options: category is shown to everyone, speaking order is random and an impostor never speaks first. Host can add 2-3 impostors, give impostors a close word, turn on a hint, or add Mr. White (no word at all, guesses at the end if caught). Your own prompts work too, one word per line.", bn: "নতুন অপশন: ক্যাটাগরি সবাই দেখতে পায়, বলার পালা র‍্যান্ডম আর ফাঁকিবাজ কখনো প্রথমে বলে না। হোস্ট ২-৩ জন ফাঁকিবাজ, কাছাকাছি শব্দ, হিন্ট, কিংবা মিস্টার হোয়াইট (কোনো শব্দই নাই, ধরা পড়লে শেষে আন্দাজ) চালু করতে পারে। নিজের শব্দও দেওয়া যায়, এক লাইনে একটা।" },
  secret: { en: "New options: split missions into do-it-now and secretly-later, and a 3-2-1 countdown before all missions are revealed. Your own missions work too — write {name} and it becomes a player's name.", bn: "নতুন অপশন: মিশন ভাগ করা যায় এখনই আর গোপনে পরে, আর সব মিশন দেখানোর আগে ৩-২-১ কাউন্টডাউন। নিজের মিশনও দেওয়া যায় — {name} লিখলে সেটা একজনের নাম হয়ে যাবে।" },
  lie: { en: "New deck: About Us questions about your own group. Your own prompts work too, one per line like: question | real answer.", bn: "নতুন ডেক: তোমাদের নিজের গ্রুপ নিয়ে About Us প্রশ্ন। নিজের প্রম্পটও দেওয়া যায়, এক লাইনে এভাবে: প্রশ্ন | আসল উত্তর।" },
  twotruths: { en: "A starter idea helps the storyteller begin. Voters can place a confidence bet (25 or 50): right earns bonus, wrong loses the bet. With story reveal on, the subject tells the story before the lie is shown. Your own starters work too.", bn: "একটা শুরুর আইডিয়া গল্প বলতে সাহায্য করে। ভোটাররা নিশ্চিত হয়ে বাজি (২৫ বা ৫০) ধরতে পারে: ঠিক হলে বোনাস, ভুল হলে বাজিটা যাবে। গল্প রিভিল চালু থাকলে মিথ্যা দেখানোর আগে গল্পটা বলতে হয়। নিজের স্টার্টারও দেওয়া যায়।" },
  maybe: { en: "New options: different-question rounds where you secretly get different words, and best-of-7 series where first to 4 wins takes it. Your own words work too.", bn: "নতুন অপশন: আলাদা প্রশ্নের রাউন্ড যেখানে দুইজন গোপনে দুইটা আলাদা শব্দ পাও, আর বেস্ট অব ৭ সিরিজ যেখানে আগে ৪ জয় পেলেই শেষ। নিজের শব্দও দেওয়া যায়।" },
  caption: { en: "New options: audience crown gives everyone a second extra vote for the crowd favourite (+50). The host can hide a caption during voting. Your own prompts work too.", bn: "নতুন অপশন: সবার ভোটের মুকুটে সবাই সবার প্রিয়টার জন্য বাড়তি একটা ভোট পায় (+৫০)। ভোটের সময় হোস্ট একটা ক্যাপশন লুকিয়ে দিতে পারে। নিজের প্রম্পটও দেওয়া যায়।" },
  mostlikely: { en: "New option: 3-2-1 countdown, everyone points on zero. An answer timer can be set too. Your own prompts work too.", bn: "নতুন অপশন: ৩-২-১ কাউন্টডাউন, শূন্যে সবাই আঙুল দেখাও। উত্তর দেওয়ার টাইমারও সেট করা যায়। নিজের প্রম্পটও দেওয়া যায়।" },
  truthdare: { en: "Some cards name a real player. Doable-right-here filter drops cards needing calls, props or going outside. Your own cards work too, and {name} becomes a player's name.", bn: "কিছু কার্ডে আসল খেলোয়াড়ের নাম আসে। এখানেই করা যাবে ফিল্টার কল, জিনিসপত্র বা বাইরে যাওয়া লাগে এমন কার্ড বাদ দেয়। নিজের কার্ডও দেওয়া যায়, {name} লিখলে সেটা একজনের নাম হবে।" },
  forehead: { en: "New: tilt play. Tap Tilt, hold the phone on the forehead, tilt down for correct and up to pass. Buttons always still work. Your own words work too.", bn: "নতুন: টিল্ট করে খেলা। টিল্ট চাপো, ফোনটা কপালে ধরো, ঠিক হলে নিচে আর পাস হলে ওপরে টিল্ট করো। বাটন সবসময়ই চলবে। নিজের শব্দও দেওয়া যায়।" },
  bomb: { en: "New modes: 3 hearts (lose one per explosion, last alive wins) and teams (the holder's team loses). Your own categories work too.", bn: "নতুন মোড: ৩টা হার্ট (বিস্ফোরণে একটা করে যাবে, শেষে যে টিকবে সে জিতবে) আর টিম (যার হাতে বোমা তার টিম হারবে)। নিজের ক্যাটাগরিও দেওয়া যায়।" },
  emoji: { en: "Pick a category: food, anime, BD or film. An answer timer can be set. Your own puzzles work too, like: 🍵🚲 | cha stall.", bn: "ক্যাটাগরি বেছে নাও: খাবার, অ্যানিমে, বিডি বা সিনেমা। উত্তর দেওয়ার টাইমারও সেট করা যায়। নিজের ধাঁধাও দেওয়া যায়, যেমন: 🍵🚲 | চায়ের দোকান।" },
  justone: { en: "Near-duplicate clues cancel too (cat/cats, hot/hotter), not only exact twins. Set a team target score and chase it together. Your own words work too.", bn: "কাছাকাছি ক্লুও বাতিল হয় (cat/cats, hot/hotter), শুধু হুবহু একই না। টিমের টার্গেট স্কোর সেট করে একসাথে সেটা ধরো। নিজের শব্দও দেওয়া যায়।" },
  knowme: { en: "Pick your stage: new, dating or long-term questions. Your own questions work too.", bn: "তোমাদের ধাপ বেছে নাও: নতুন, ডেটিং চলছে বা অনেকদিনের প্রশ্ন। নিজের প্রশ্নও দেওয়া যায়।" },
  wouldrather: { en: "New BD-life deck. Predict mode: also guess your partner's pick — the history shows if you called it, still no points. Defend mode gives 10 seconds to defend your pick. Your own pairs work too, like: cha date | rickshaw ride.", bn: "নতুন বিডি লাইফ ডেক। আন্দাজ মোডে পার্টনার কী বাছবে সেটাও ধরো — আন্দাজ মিলল কিনা লিস্টে দেখা যাবে, তবু পয়েন্ট নেই। ডিফেন্ড মোডে নিজের পছন্দ বোঝাতে ১০ সেকেন্ড পাবে। নিজের জোড়াও দেওয়া যায়, যেমন: চা ডেট | রিকশা ভ্রমণ।" },
  whoami: { en: "Tap a question chip to ask fast, or type your own. Your own cards work too, like: Luffy | anime captain.", bn: "দ্রুত প্রশ্ন করতে চিপে ট্যাপ করো, বা নিজে লেখো। নিজের কার্ডও দেওয়া যায়, যেমন: লুফি | অ্যানিমে ক্যাপ্টেন।" },
  deeptalk: { en: "Decks: Light to Deep ladder (starts easy, gets deeper each round), Light only, Deep only, or About Us relationship questions. Your own questions work too.", bn: "ডেক: হালকা থেকে গভীর সিঁড়ি (সহজে শুরু, প্রতি রাউন্ডে গভীর), শুধু হালকা, শুধু গভীর, বা আমাদের নিয়ে সম্পর্কের প্রশ্ন। নিজের প্রশ্নও দেওয়া যায়।" },
};
for (const [id, extra] of Object.entries(EXTRA)) {
  if (HELP[id]) HELP[id].extra = extra;
}
// comeback note only on games where last place can
// actually score in the final round, announced not hidden
const COMEBACK_GAMES = ["faking", "secret", "lie", "twotruths", "caption", "mostlikely", "bomb", "emoji", "redgreen"];
for (const [id, h] of Object.entries(HELP)) {
  if (!COMEBACK_GAMES.includes(id)) continue;
  const note = {
    en: " Comeback: last place gets double points in the final round (host can turn it off).",
    bn: " কামব্যাক: শেষ রাউন্ডে সবার পেছনের জন ডাবল পয়েন্ট পাবে (হোস্ট বন্ধ করতে পারে)।",
  };
  if (h.extra) { h.extra = { en: h.extra.en + note.en, bn: h.extra.bn + note.bn }; }
  else h.extra = { en: note.en.trim(), bn: note.bn.trim() };
}
// help for one game id, or null if we do not know it
export function helpFor(id) {
  return HELP[id] || null;
}
