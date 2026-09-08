// Pre-defined static data lists for PrayerLife

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  requirement: string;
}

export const GAME_BADGES: Badge[] = [
  {
    id: "first_prayer",
    name: "PrayerLife Beginning",
    description: "You began your journey by creating your first prayer entry.",
    icon: "🔥",
    color: "from-amber-400 to-orange-500",
    requirement: "CREATE 1 PRAYER ENTRY"
  },
  {
    id: "streak_3",
    name: "Steady Heart",
    description: "You practiced a steady prayer rhythm for three days.",
    icon: "⚡",
    color: "from-yellow-400 to-yellow-600",
    requirement: "MAINTAIN A 3-DAY RHYTHM"
  },
  {
    id: "prayer_10",
    name: "Faithful Rhythm",
    description: "You built consistency by recording ten prayer entries.",
    icon: "🏰",
    color: "from-blue-400 to-indigo-600",
    requirement: "LOG 10 PRAYER ENTRIES"
  },
  {
    id: "first_answered",
    name: "Grateful Heart",
    description: "You recorded and celebrated a story of God’s faithfulness.",
    icon: "🙌",
    color: "from-green-400 to-emerald-600",
    requirement: "RECORD 1 ANSWERED PRAYER"
  },
  {
    id: "answered_5",
    name: "Story of Faithfulness",
    description: "You recorded five moments of answered prayer or faithful provision.",
    icon: "🏆",
    color: "from-purple-400 to-fuchsia-600",
    requirement: "RECORD 5 ANSWERED PRAYERS"
  },
  {
    id: "first_shared",
    name: "Prayer Encourager",
    description: "You encouraged others by sharing a prayer intention.",
    icon: "🌟",
    color: "from-cyan-400 to-blue-600",
    requirement: "SHARE 1 PRAYER INTENTION"
  },
  {
    id: "ai_focused",
    name: "Clear Asking",
    description: "You practiced bringing a clear and specific request before God.",
    icon: "🎯",
    color: "from-sky-400 to-teal-500",
    requirement: "USE THE CLARITY HELPER"
  }
];

export interface QuizQuestion {
  id: string;
  text: string;
  options: { value: string; label: string }[];
}

export const ONBOARDING_QUESTIONS: QuizQuestion[] = [
  {
    id: "frequency",
    text: "In this season, how often are you praying or turning your heart toward God?",
    options: [
      { value: "rarely", label: "Mostly when I feel overwhelmed or in need" },
      { value: "weekly", label: "A few times a week" },
      { value: "daily", label: "Daily, as part of my rhythm with God" },
      { value: "restless", label: "Throughout the day, and I want to grow deeper" }
    ]
  },
  {
    id: "barrier",
    text: "What feels like the biggest obstacle in your prayer life right now?",
    options: [
      { value: "distraction", label: "Lack of focus — my mind often wanders" },
      { value: "vagueness", label: "Unclear requests — I’m not always sure what to ask" },
      { value: "time", label: "Finding time in a busy schedule" },
      { value: "assurance", label: "Uncertainty — needing fresh confidence that God hears me" }
    ]
  },
  {
    id: "focus",
    text: "Where would you most like to grow in prayer right now?",
    options: [
      { value: "healing", label: "Healing, peace, and restoration" },
      { value: "calling", label: "Clarity for my calling, work, and next steps" },
      { value: "boldness", label: "Confidence to pray clear, faith-filled prayers" },
      { value: "relationships", label: "Growing in prayer with others" }
    ]
  }
];

export const PLANS_TEMPLATES = {
  healing: {
    title: "Prayer Path for Peace and Restoration",
    subtitle: "A 5-step prayer rhythm to help you bring your concerns to God, receive His peace, and remember His faithfulness.",
    steps: [
      "1. Morning Release (5m): Bring today’s concerns before God and write them honestly in your PrayerLife journal.",
      "2. Ask with Clarity (5m): Use the Prayer Clarity Helper to shape one concern into a clear, faith-filled request.",
      "3. Remember What Is True (3m): Speak Romans 8:31 aloud and remember that God is for you in this situation.",
      "4. Remember His Faithfulness (2m): Record one answered prayer, provision, or sign of God’s care.",
      "5. Pray for Others: Choose a friend or loved one and lift that person before the Lord."
    ]
  },
  calling: {
    title: "Prayer Path for Calling and Next Steps",
    subtitle: "A 5-step prayer rhythm to help you seek God’s wisdom, clarify your next step, and move forward with faith.",
    steps: [
      "1. Clarity (5m): Write the work, calling, decision, or next step you are bringing before God.",
      "2. Prayer Clarity: Use the Prayer Clarity Helper to shape your thoughts into a clear, faith-filled request.",
      "3. Ask with Confidence: Bring your request before the Father with faith and expectancy.",
      "4. Daily Rhythm (2m): Record one prayer entry each day as you continue seeking God’s direction.",
      "5. Pray for Others: Choose a friend or loved one and lift that person before the Lord."
    ]
  },
  boldness: {
    title: "Prayer Path for a Busy Season",
    subtitle: "A 5-step prayer rhythm to help you make space for God, pray with confidence, and keep returning to His presence throughout your day.",
    steps: [
      "1. Bring One Need Before God (5m): Name one situation you are carrying and bring it before the Father with honesty and faith.",
      "2. Ask with Clarity: Write your request as clearly as you can, including helpful details such as names, timing, or specific needs.",
      "3. Ask and Believe: Bring your request before God with confidence and expectation.\nScripture to stand on: “Whatever you ask for in prayer, believe that you have received it, and it will be yours.” — Mark 11:24",
      "4. Daily Rhythm: Record one PrayerLife entry each day as you build a steady rhythm of prayer.",
      "5. Pray for Others: Choose a friend or loved one and lift that person before the Lord."
    ]
  },
  relationships: {
    title: "Prayer Path for a Deeper Relationship with God",
    subtitle: "A 5-step prayer rhythm to help you draw nearer to God, pray with bold faith, and recognize His faithfulness along the way.",
    steps: [
      "1. Pray with Boldness (5m): Choose one prayer, preferably a bold one, and bring it before the throne of grace with confidence.",
      "2. Pray with Faith: Write out the prayer with compassion, clarity, and faith.\nScripture to stand on: “Whatever you ask for in prayer, believe that you have received it, and it will be yours.” — Mark 11:24",
      "3. Keep a Prayer Record: Log this prayer in your PrayerLife journal so you can return to it again and again.",
      "4. Remember His Faithfulness: Record answered prayers, provision, encouragement, or signs of God’s care.",
      "5. Pray with Scripture: Choose one Scripture promise and pray it over the request you are carrying before God."
    ]
  }
};

export const SCRIPTURES_LIST = [
  { text: "Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.", ref: "Philippians 4:6" },
  { text: "Therefore I tell you, whatever you ask for in prayer, believe that you have received it, and it will be yours.", ref: "Mark 11:24" },
  { text: "What, then, shall we say in response to these things? If God is for us, who can be against us?", ref: "Romans 8:31" },
  { text: "The prayer of a righteous person is powerful and effective.", ref: "James 5:16" },
  { text: "But those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary.", ref: "Isaiah 40:31" },
  { text: "Ask and it will be given to you; seek and you will find; knock and the door will be opened to you.", ref: "Matthew 7:7" }
];
