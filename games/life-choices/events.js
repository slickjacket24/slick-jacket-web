// One life is a short, replayable walk through five stages. Each run draws
// a compact set of moments; flags from earlier choices shape the moments ahead.
export const STAGES = [
  {
    name: 'Childhood',
    ages: [6, 12],
    count: 2,
    events: [
      {
        prototype: 'coast',
        text: 'At low tide, you find a tiny crab stranded far from the water. The harbor is still waking up.',
        choices: [
          { t: 'Carry it back to a tide pool in a paper cup.', fx: { joy: 5, wisdom: 3 }, mood: '🦀', mem: 'Rescued a tiny crab at low tide.', thread: 'community' },
          { t: 'Find a neighbor who knows the shoreline.', fx: { love: 6, wisdom: 2 }, mood: '😊', thread: 'community' },
          { t: 'Watch from a respectful distance, then let the tide turn.', fx: { joy: 2, wisdom: 4 }, mood: '🌊' },
        ],
      },
      {
        prototype: 'city',
        text: 'A new family has moved into the busy building downstairs. Their boxes are stacked in the hall.',
        choices: [
          { t: 'Bring over a welcome note and something to eat.', fx: { love: 7, joy: 3 }, mood: '🥧', thread: 'community', mem: 'Welcomed a new family to the building.' },
          { t: 'Draw a little map of the neighborhood for them.', fx: { wisdom: 5, love: 3 }, mood: '🗺️', thread: 'community' },
          { t: 'Give them space and say hello when you cross paths.', fx: { wisdom: 2, joy: 2 }, mood: '🙂' },
        ],
      },
      {
        prototype: 'rural',
        text: 'The morning chores are waiting, and the fields are silver with dew.',
        choices: [
          { t: 'Get up early and learn the routine by doing it.', fx: { wisdom: 7, joy: 2 }, mood: '🌾' },
          { t: 'Ask someone at home to make it a shared morning.', fx: { love: 6, joy: 2 }, mood: '😊', thread: 'family' },
          { t: 'Finish quickly, then take the long way home.', fx: { joy: 5, wisdom: 2 }, mood: '🌤️' },
        ],
      },
      {
        prototype: 'wealthy',
        text: 'Your family can send you to a summer program. There is one place, and you get to choose what to study.',
        choices: [
          { t: 'Choose the subject that makes you lose track of time.', fx: { joy: 5, wisdom: 4 }, mood: '✨', thread: 'ambition' },
          { t: 'Pick the most prestigious program on the list.', fx: { wealth: 4, wisdom: 3 }, mood: '📜' },
          { t: 'Ask whether someone else could use the place too.', fx: { love: 7, wisdom: 2 }, mood: '💛', thread: 'generosity' },
        ],
      },
      {
        anchor: true,
        text: 'A new kid at school sits alone at lunch.',
        choices: [
          { t: 'Make room at your table and share your snacks.', fx: { love: 12, joy: 5 }, flag: 'bestfriend', mood: '😊', mem: 'Made room for a new friend.' },
          { t: 'Stick with the friends you already know.', fx: { joy: 2 }, mood: '😐' },
          { t: 'Go along with the others teasing them.', fx: { love: -10, wisdom: 3 }, flag: 'guilt', mood: '😔', mem: 'Wished you had stood up for someone.' },
        ],
      },
      {
        text: 'Biscuit, the dog who grew up beside you, is gone.',
        choices: [
          { t: 'Let yourself cry, and make a little goodbye ritual.', fx: { wisdom: 8, love: 5, joy: -5 }, mood: '🥺', mem: 'Said a proper goodbye to Biscuit.', thread: 'grief' },
          { t: 'Keep busy and hope the sadness passes.', fx: { joy: -8 }, flag: 'bottled', mood: '😶' },
        ],
      },
      {
        text: 'You find a crumpled twenty-dollar bill on the sidewalk.',
        choices: [
          { t: 'Spend it on candy to share with everyone.', fx: { joy: 8, love: 5 }, mood: '😄' },
          { t: 'Tuck it into your savings jar.', fx: { wealth: 8, wisdom: 3 }, flag: 'saver', mood: '🙂' },
          { t: 'Give it to a teacher in case someone lost it.', fx: { wisdom: 8 }, mood: '😇' },
        ],
      },
    ],
  },
  {
    name: 'Teen years',
    ages: [13, 19],
    count: 2,
    events: [
      {
        text: 'Your parents tell you they have decided to separate.',
        choices: [
          { t: 'Tell them honestly how you feel.', fx: { wisdom: 10, love: 4, joy: -6 }, mood: '😢', thread: 'honesty' },
          { t: 'Push back against every rule you can.', fx: { joy: 4, love: -8 }, flag: 'wild', mood: '😠' },
          { t: 'Put your energy into school and a plan of your own.', fx: { wisdom: 6, wealth: 4, joy: -4 }, mood: '😐', thread: 'ambition' },
        ],
      },
      {
        req: 'bestfriend',
        text: 'Your friend wants to start a band. Neither of you can really play yet.',
        choices: [
          { t: 'Borrow a guitar and learn loudly together.', fx: { joy: 14, love: 6 }, flag: 'artist', mood: '🤘', mem: 'Made music with your oldest friend.' },
          { t: 'Cheer them on, but keep your own plans.', fx: { wisdom: 6, love: -2 }, mood: '🙂' },
        ],
      },
      {
        anchor: true,
        text: 'Someone you barely know asks you to the school dance.',
        choices: [
          { t: 'Say yes. An ordinary night might surprise you.', fx: { joy: 10, love: 6 }, flag: 'romantic', mood: '💃', mem: 'Danced without worrying how it looked.' },
          { t: 'Thank them kindly and spend the evening your way.', fx: { wisdom: 3, joy: 2 }, mood: '😊' },
        ],
      },
    ],
  },
  {
    name: 'Young adulthood',
    ages: [20, 34],
    count: 3,
    events: [
      {
        prototype: 'coast',
        text: 'Years later, the harbor is changing. A local group asks for help caring for the shoreline you grew up beside.',
        choices: [
          { t: 'Help bring neighbors together for a weekend cleanup.', fx: { love: 6, joy: 4 }, mood: '🌊', thread: 'community', mem: 'Helped care for the shore that raised you.' },
          { t: 'Use what you have learned to plan a restoration project.', fx: { wisdom: 7, wealth: 2 }, mood: '🌱', thread: 'ambition' },
          { t: 'Take the experience somewhere new, then see where you land.', fx: { joy: 5, wisdom: 3 }, mood: '🧭', thread: 'wanderlust' },
        ],
      },
      {
        prototype: 'city',
        text: 'A familiar face from your old block remembers you and offers a lead on a city opportunity.',
        choices: [
          { t: 'Take the introduction and make the most of it.', fx: { wealth: 5, wisdom: 4 }, mood: '🏙️', thread: 'ambition' },
          { t: 'Bring a friend along so you can both apply.', fx: { love: 6, wisdom: 2 }, mood: '🤝', thread: 'community' },
          { t: 'Build something with the people already around you.', fx: { joy: 4, love: 4 }, mood: '✨', thread: 'creativity' },
        ],
      },
      {
        prototype: 'rural',
        text: 'Back home, a familiar piece of land needs a new plan for the years ahead.',
        choices: [
          { t: 'Work with your family to keep it going.', fx: { love: 6, wisdom: 3 }, mood: '🌾', thread: 'family' },
          { t: 'Help turn part of it into a place for the whole community.', fx: { love: 5, wisdom: 5 }, mood: '🌱', thread: 'community' },
          { t: 'Follow a different path, and stay connected from afar.', fx: { joy: 5, wealth: 3 }, mood: '🛤️', thread: 'wanderlust' },
        ],
      },
      {
        prototype: 'wealthy',
        text: 'A family connection offers you an introduction that could open an important door.',
        choices: [
          { t: 'Take the opportunity and earn your place.', fx: { wealth: 5, wisdom: 4 }, mood: '🚪', thread: 'ambition' },
          { t: 'Ask to be considered on the same terms as everyone else.', fx: { wisdom: 6, joy: 2 }, mood: '🧭', thread: 'honesty' },
          { t: 'Use the introduction to bring someone else into the room.', fx: { love: 7, wisdom: 2 }, mood: '🤝', thread: 'generosity' },
        ],
      },
      {
        anchor: true,
        text: 'A dependable job offers security. Somewhere else, a dream is asking for a chance.',
        choices: [
          { t: 'Take the steady job and build a foundation.', fx: { wealth: 15, joy: -5 }, flag: 'corporate', mood: '😌' },
          { t: 'Give your own idea an honest chance.', fx: { joy: 12, wealth: -8 }, flag: 'dreamer', mood: '✨', mem: 'Took a chance on a dream of your own.' },
          { t: 'Spend a year seeing how wide the world is.', fx: { wisdom: 12, joy: 8, wealth: -10 }, mood: '🌍', mem: 'Went where the road took you.', thread: 'wanderlust' },
        ],
      },
      {
        req: 'wild',
        text: 'A late night out ends with a police station, a long wait, and a lot to think about.',
        choices: [
          { t: 'Own your part in it and make a change.', fx: { wisdom: 14, joy: -4 }, mood: '😮‍💨' },
          { t: 'Blame everyone else and move on.', fx: { love: -10, wealth: -6 }, mood: '😤' },
        ],
      },
      {
        req: 'saver',
        text: 'A careful habit has left you with a little cushion. A cousin asks for help opening a neighborhood repair shop.',
        choices: [
          { t: 'Back their idea with some of your savings.', fx: { wealth: -8, love: 6, joy: 4 }, flag: 'investor', mood: '🛠️', mem: 'Put a little security behind someone else’s dream.' },
          { t: 'Keep the cushion for the future you are building.', fx: { wealth: 8, wisdom: 3 }, mood: '🏦', mem: 'Protected the steady ground you had worked for.' },
          { t: 'Offer your time and help them plan a smaller start.', fx: { wisdom: 6, love: 4 }, mood: '🧰', thread: 'community' },
        ],
      },
      {
        req: 'romantic',
        text: 'At a hometown gathering, you run into the person who once asked you to the school dance. The years have changed you both, but the conversation is easy.',
        choices: [
          { t: 'Meet for coffee and see what life might hold.', fx: { love: 12, joy: 6 }, flag: 'married', mood: '💛', mem: 'Found a new beginning in an old connection.' },
          { t: 'Enjoy the reunion, then leave it as a good memory.', fx: { wisdom: 5, joy: 3 }, mood: '🌤️', mem: 'Let a tender memory stay just as it was.' },
        ],
      },
      {
        text: 'You meet someone who makes an ordinary Tuesday feel different.',
        choices: [
          { t: 'Let them in and build something together.', fx: { love: 18, joy: 10 }, flag: 'married', mood: '💛', mem: 'Chose to build a life with someone.' },
          { t: 'Keep your independence and make room for other things.', fx: { wealth: 8, love: -4 }, mood: '🙂' },
        ],
      },
      {
        req: 'guilt',
        text: 'Years later, you cross paths with the classmate you once laughed at.',
        choices: [
          { t: 'Offer a real apology without asking for anything back.', fx: { wisdom: 10, love: 8 }, flag: 'reconciled', mood: '🥲', mem: 'Found the courage to make an apology.' },
          { t: 'Let the moment pass; the past feels complicated.', fx: { joy: -4 }, mood: '😶' },
        ],
      },
    ],
  },
  {
    name: 'Midlife',
    ages: [35, 59],
    count: 2,
    events: [
      {
        anchor: true,
        text: 'After a run of busy years, you notice that your own needs have been easy to postpone.',
        choices: [
          { t: 'Put a quiet morning for rest on your calendar each week.', fx: { vitality: 10, joy: 3 }, mood: '🌿', mem: 'Made room for your own energy.' },
          { t: 'Push through one more deadline and rest later.', fx: { wealth: 5, vitality: -9, joy: -3 }, mood: '😮‍💨' },
          { t: 'Ask someone you trust to help you make a routine that lasts.', fx: { vitality: 7, wisdom: 3 }, mood: '🙂', thread: 'care' },
        ],
      },
      {
        req: 'married',
        text: 'Your partner wonders what it might be like to raise a child together.',
        choices: [
          { t: 'Say yes to the unknown and start a family.', fx: { love: 16, joy: 8, wealth: -8 }, flag: 'parent', mood: '🥰', mem: 'Welcomed a new little person into the family.' },
          { t: 'Talk honestly: this is not the life you want right now.', fx: { love: -4, wealth: 5 }, mood: '😟' },
        ],
      },
      {
        req: 'corporate',
        text: 'A promotion could change your finances, but it would ask for nearly every evening.',
        choices: [
          { t: 'Take it, knowing what you are trading for it.', fx: { wealth: 18, love: -8, joy: -6, vitality: -8 }, flag: 'workaholic', mood: '💼' },
          { t: 'Decline and protect some time for yourself.', fx: { joy: 8, love: 6, vitality: 5 }, mood: '😌' },
        ],
      },
      {
        req: 'investor',
        text: 'The little repair shop you helped open has become a neighborhood fixture. Its owner asks what you think should happen next.',
        choices: [
          { t: 'Help them train someone new and keep the doors open.', fx: { love: 8, wisdom: 6, wealth: 3 }, mood: '🔧', mem: 'Helped a small local dream take root.', thread: 'community' },
          { t: 'Take a modest return and invest in a dream of your own.', fx: { wealth: 9, joy: 5 }, flag: 'dreamer', mood: '✨' },
          { t: 'Step back with gratitude for what you helped begin.', fx: { joy: 5, wisdom: 5 }, mood: '🌿' },
        ],
      },
      {
        req: 'dreamer',
        text: 'After years of work, someone finally notices your passion project.',
        choices: [
          { t: 'Take the opportunity and see where it goes.', fx: { wealth: 16, joy: 10 }, mood: '🎉', mem: 'Saw a long-held idea find an audience.' },
          { t: 'Keep it small, personal, and entirely yours.', fx: { joy: 8, wisdom: 8 }, mood: '😎' },
        ],
      },
      {
        text: 'A parent becomes seriously ill. The days suddenly feel too short.',
        choices: [
          { t: 'Go home and be present as much as you can.', fx: { love: 14, wisdom: 8, wealth: -10 }, mood: '😢', mem: 'Was there for your parent when it mattered.', thread: 'care' },
          { t: 'Help in the ways you can, while caring for your own life too.', fx: { wealth: -4, love: 2 }, mood: '😔' },
        ],
      },
      {
        text: 'A small car accident turns into an unexpectedly heated conversation.',
        choices: [
          { t: 'Say exactly what you are thinking.', fx: { joy: -5, love: -3, vitality: -3 }, mood: '😠' },
          { t: 'Take a breath, exchange details, and let the moment pass.', fx: { wisdom: 6, vitality: 2 }, mood: '😮‍💨' },
          { t: 'Find something absurd enough to laugh about.', fx: { joy: 5, wisdom: 4, vitality: 2 }, mood: '😂' },
        ],
      },
    ],
  },
  {
    name: 'Later years',
    ages: [60, 82],
    count: 3,
    events: [
      {
        req: 'parent',
        text: 'Your grown child arrives at the door with someone small in their arms.',
        choices: [
          { t: 'Make it your new mission to spoil this grandchild.', fx: { joy: 14, love: 12 }, mood: '🥰', mem: 'Got to meet the next little branch of the family.' },
          { t: 'Share stories, recipes, and the things you learned the hard way.', fx: { wisdom: 10, love: 10 }, mood: '😊', mem: 'Passed a few stories on to the next generation.', thread: 'legacy' },
        ],
      },
      {
        req: 'workaholic',
        text: 'Retirement is quieter than you pictured. There is room to decide what comes next.',
        choices: [
          { t: 'Reach out to the friends you miss.', fx: { love: 10, joy: 6 }, mood: '🥲', mem: 'Found your way back to an old friend.' },
          { t: 'Start something new, at your own pace.', fx: { wealth: 4, joy: 3, vitality: 3 }, mood: '🌱' },
        ],
      },
      {
        req: 'artist',
        text: 'A box of old recordings turns up while you are sorting through keepsakes. One of your old bandmates asks if you would play together again.',
        choices: [
          { t: 'Say yes. You do not have to be good for it to matter.', fx: { joy: 10, love: 7, vitality: 2 }, mood: '🎸', mem: 'Made music with an old friend, just for the joy of it.' },
          { t: 'Share the recordings and tell the stories behind them.', fx: { wisdom: 8, love: 5 }, mood: '📼', mem: 'Passed along the story behind the songs.', thread: 'legacy' },
          { t: 'Keep the music private and let the memory be enough.', fx: { joy: 4, wisdom: 3 }, mood: '🎶' },
        ],
      },
      {
        req: 'bottled',
        text: 'A quiet afternoon brings back a feeling you tucked away a long time ago.',
        choices: [
          { t: 'Talk it through with someone you trust.', fx: { wisdom: 12, joy: 8, vitality: 3 }, flag: 'openedUp', mood: '😌', mem: 'Let yourself ask for a little help.' },
          { t: 'Give yourself time; you do not have to solve it today.', fx: { joy: 1, wisdom: 2 }, mood: '🌤️' },
        ],
      },
      {
        anchor: true,
        text: 'You have a little time and a little savings. What sounds like you?',
        choices: [
          { t: 'Give some of it to a cause close to your heart.', fx: { love: 10, wisdom: 6, wealth: -10 }, mood: '😇', mem: 'Left something good behind for others.', thread: 'generosity' },
          { t: 'Take one more grand adventure, just because.', fx: { joy: 14, wealth: -8, vitality: 3 }, mood: '🏔️', mem: 'Went looking for one more beautiful view.' },
          { t: 'Keep a little aside for the people you love.', fx: { wealth: 6, love: 4 }, mood: '🙂' },
        ],
      },
      {
        text: 'The neighborhood library needs volunteers to keep its doors open.',
        choices: [
          { t: 'Give them a morning a week and meet the regulars.', fx: { love: 8, joy: 6, vitality: 3 }, mood: '📚', mem: 'Found a new community among familiar books.', thread: 'community' },
          { t: 'Donate a little and enjoy the library while it lasts.', fx: { wealth: -4, wisdom: 3 }, mood: '💛' },
          { t: 'Be grateful for what you already have time to enjoy.', fx: { joy: 5, wisdom: 3 }, mood: '🌿' },
        ],
      },
    ],
  },
];
