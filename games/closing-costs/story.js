// Neighborhood listings and the people who notice different things in them.
export const HOUSES = [
  {
    id: 'ranch', name: 'The Ranch', price: 180000, sellerFloor: 165000, x: -22, color: 0xd8c9a3,
    rooms: [
      { id: 'living', name: 'Living room', clue: 'The front doorway is 26 inches wide. The wider side door is 42 inches and sticks in damp weather.', issue: 'entry' },
      { id: 'bedroom', name: 'Back bedroom', clue: 'The closet tracks are bent. The door stops six inches short unless you lift it.', issue: 'closet' },
    ],
    conditions: [
      { id: 'closet', label: 'seller rehangs the closet door' },
      { id: 'side-door', label: 'seller services the wider side door' },
    ],
  },
  {
    id: 'bungalow', name: 'The Bungalow', price: 240000, sellerFloor: 220000, x: 0, color: 0xb8c7b0,
    rooms: [
      { id: 'front', name: 'Front room', clue: 'Hot water lasts four minutes. Four and a half if nobody runs the dishwasher.', issue: 'hot-water' },
      { id: 'kitchen', name: 'Kitchen', clue: 'A brown ring stains the ceiling above the pantry. Two possums have made the pantry their own.', issue: 'roof-and-pantry' },
    ],
    conditions: [
      { id: 'heater', label: 'seller replaces the water heater' },
      { id: 'shingles', label: 'seller replaces the roof shingles' },
      { id: 'pantry', label: 'seller clears and seals the pantry' },
    ],
  },
  {
    id: 'colonial', name: 'The Colonial', price: 310000, sellerFloor: 285000, x: 22, color: 0xc98f7a,
    rooms: [
      { id: 'foyer', name: 'Foyer', clue: 'Fourteen stairs lead to the bedrooms. There is no landing and no railing on the left.', issue: 'stairs' },
      { id: 'study', name: 'Study', clue: 'The bookcase wall sounds hollow. The window gets good morning light.', issue: 'hollow-wall' },
    ],
    conditions: [
      { id: 'rail', label: 'seller installs a stair railing' },
      { id: 'wall', label: 'seller has the hollow wall inspected and secured' },
    ],
  },
];

export const CLIENTS = [
  {
    id: 'vic', name: 'Vic Moretti', title: 'getaway driver', budget: 210000, openingOffer: 175000,
    brief: 'A feared getaway driver. His old dog Biscuit rides in a wagon; his daughter Nina comes along.',
    need: 'A route Biscuit and the wagon can actually use.',
    dealbreaker: 'The wagon cannot clear the entry, and Vic will not carry Biscuit.',
    lead: {
      ranch: { room: 'living', kind: 'wagon' },
      bungalow: { room: 'front', kind: 'measure' },
      colonial: { room: 'foyer', kind: 'stairs' },
    },
    reactions: {
      ranch: { line: 'The front opening is twenty-six. I thought it was thirty.', outcome: 'Biscuit gets the wide side entrance and a level path to the porch.' },
      bungalow: { line: 'Thirty-four inches. The wagon clears. I still measure every doorway.', outcome: 'Biscuit and the wagon fit through the front entry.' },
      colonial: { line: 'Fourteen steps. Biscuit and the wagon are staying downstairs.', outcome: 'Vic declines the upstairs bedrooms.' },
    },
  },
  {
    id: 'marg', name: 'Marguerite Fell', title: 'document forger', budget: 260000, openingOffer: 225000,
    brief: 'Retired, allegedly. She wants even light, dry air, and a place where paper can rest.',
    need: 'A dry room with steady light for her paper archive.',
    dealbreaker: 'A known roof leak without a written shingle repair.',
    lead: {
      ranch: { room: 'bedroom', kind: 'light' },
      bungalow: { room: 'kitchen', kind: 'roof' },
      colonial: { room: 'study', kind: 'light' },
    },
    reactions: {
      ranch: { line: 'North light. I can work with it. I cannot work with damp.', outcome: 'Marguerite uses the back bedroom as a dry paper room.' },
      bungalow: { line: 'That ring is from a leak. Paper keeps a better memory than people.', outcome: 'The shingle condition is written into the Bungalow closing.' },
      colonial: { line: 'Good morning light. No damp smell in here.', outcome: 'Marguerite keeps the bright study for her paper archive.' },
    },
  },
  {
    id: 'benny', name: 'Benny Two-Phones', title: 'fence', budget: 340000, openingOffer: 295000,
    brief: 'A quiet-moving fence with two phones, a careful inventory, and no wish to explain either.',
    need: 'Private storage that does not invite questions or extra tenants.',
    dealbreaker: 'A shared, unsealed pantry with possums.',
    lead: {
      ranch: { room: 'bedroom', kind: 'storage' },
      bungalow: { room: 'kitchen', kind: 'possums' },
      colonial: { room: 'study', kind: 'hidden-wall' },
    },
    reactions: {
      ranch: { line: 'A closet that sticks is storage until it refuses to open. I have met both kinds.', outcome: 'Benny takes the back bedroom closet for inventory.' },
      bungalow: { line: 'Possums in the pantry. I need storage without tenants.', outcome: 'The pantry is cleared and sealed before Benny moves in.' },
      colonial: { line: 'Hollow behind the bookcase. Useful space, if it is sound.', outcome: 'Benny uses the study wall for quiet, inspected storage.' },
    },
  },
];