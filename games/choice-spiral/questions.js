// Trait scores describe the motivation expressed by an answer, not a right or wrong choice.
export const TRAITS = {
  bold: 'Boldness',
  care: 'Empathy',
  logic: 'Logic',
  whimsy: 'Whimsy',
  order: 'Order',
};

export const TRAIT_READS = {
  bold: 'taking initiative, speaking plainly, and accepting agency for the outcome',
  care: 'protecting people, showing consideration, and valuing connection',
  logic: 'weighing evidence, comparing tradeoffs, and wanting clear terms',
  whimsy: 'choosing novelty, wonder, creativity, and room for surprise',
  order: 'relying on steady plans, clear boundaries, and consistent principles',
};

export const QUESTION_CATEGORIES = {
  social: 'Social',
  creative: 'Creative',
  practical: 'Practical',
  surreal: 'Surreal',
  relationship: 'Relationships',
};

const q = (deep, category, text, options, extraTags = []) => ({
  deep,
  category,
  tags: [...new Set([category, ...extraTags])],
  text,
  options,
});
const o = (text, fx) => ({ text, fx });

// Primary categories are sampled evenly at both depths. Secondary tags preserve
// useful crossovers (for example, a social moment that is also about a relationship).
export const QUESTIONS = [
  // QUICK · SOCIAL (6)
  q(false, 'social', 'Cats or dogs?', [
    o('Cats — quiet company that leaves room for my own thoughts', { order: 1, whimsy: 1 }),
    o('Dogs — their excitement can turn an ordinary walk into a plan', { care: 1, bold: 1 }),
  ], ['relationship']),
  q(false, 'social', 'Karaoke night invite?', [
    o('Pick a song I know by heart and enjoy the room singing along', { care: 1, whimsy: 1 }),
    o('Take a solo; the first note is the hardest part', { bold: 2 }),
    o('Request a song for someone else — I like being part of their moment', { care: 1, order: 1 }),
  ], ['creative']),
  q(false, 'social', 'A group chat is picking a place to eat and going in circles.', [
    o('Name the place I keep hoping someone will suggest', { bold: 1, whimsy: 1 }),
    o('Check whether anyone has a constraint before we settle', { care: 2 }),
    o('Narrow it to two options and let a quick vote decide', { logic: 1, order: 1 }),
  ], ['practical']),
  q(false, 'social', 'Someone gives you a compliment you are not sure you believe.', [
    o('Say thanks; I do not need to cross-examine a kind moment', { care: 1, order: 1 }),
    o('Ask what they noticed — now I am curious', { logic: 1, whimsy: 1 }),
    o('Tell them one specific thing I appreciate about them too', { bold: 1, care: 1 }),
  ], ['relationship']),
  q(false, 'social', 'A conversation at a party has a tiny awkward silence.', [
    o('Let the pause breathe; someone may be finding their words', { care: 1, order: 1 }),
    o('Ask about something nearby that caught my eye', { bold: 1, logic: 1 }),
    o('Offer a wonderfully unnecessary question, like “which soup is most suspicious?”', { whimsy: 2 }),
  ]),
  q(false, 'social', 'The event is still going, but your social battery is blinking red.', [
    o('Thank the host while I still have energy to mean it', { care: 1, order: 1 }),
    o('Stay for one more conversation that feels worth having', { bold: 1, care: 1 }),
    o('Step outside for a few minutes, then see how the night feels', { whimsy: 1, order: 1 }),
  ], ['relationship']),

  // QUICK · CREATIVE (6)
  q(false, 'creative', 'Pizza: pineapple allowed?', [
    o('Yes — I like the sharp-sweet contrast against the salty bits', { whimsy: 1, logic: 1 }),
    o('No — if I want fruit, I would rather have it as its own thing', { order: 2 }),
    o('Depends what else is on it; the whole slice has to balance', { logic: 2 }),
  ]),
  q(false, 'creative', 'A blank notebook appears on your desk. What is its first job?', [
    o('Catch scraps of ideas before they disappear', { whimsy: 1, bold: 1 }),
    o('Keep track of the projects I have already promised myself', { order: 2 }),
    o('Draft a note to someone I have been meaning to contact', { care: 2 }),
  ]),
  q(false, 'creative', 'Pick a tiny creative challenge: invent a new holiday or redesign a spoon?', [
    o('The holiday — it could give people a reason to gather', { care: 2 }),
    o('The spoon — I would enjoy making a familiar object feel better', { logic: 1, whimsy: 1 }),
    o('Both; the spoon can be the official prize for the holiday', { bold: 1, whimsy: 1 }),
  ]),
  q(false, 'creative', 'You get to choose the opening song for a road trip.', [
    o('A song everyone knows; a shared chorus beats a perfect playlist', { care: 2 }),
    o('Something new; the drive can be its first audience', { whimsy: 2 }),
    o('A track exactly the length of the first leg — no mid-drive skipping', { logic: 1, order: 1 }),
  ], ['social']),
  q(false, 'creative', 'A tiny blank wall in your room is yours to change.', [
    o('Use a color that changes the room when the light shifts', { whimsy: 2 }),
    o('Make a photo spot friends can add to over time', { care: 2 }),
    o('Put up a shelf for the small things that keep going missing', { order: 2 }),
  ], ['practical']),
  q(false, 'creative', 'Make a 10-second film with your phone. What is it about?', [
    o('An everyday object appearing in increasingly unlikely places', { whimsy: 2 }),
    o('A friend doing the small thing they love most', { care: 2 }),
    o('A familiar task shown in one satisfyingly clever sequence', { logic: 1, order: 1 }),
  ], ['social']),

  // QUICK · PRACTICAL (6)
  q(false, 'practical', 'Sunrise or sunset?', [
    o('Sunrise — I like having a little time before the day starts asking for me', { order: 1, bold: 1 }),
    o('Sunset — it is when the people I like are finally free', { care: 1, whimsy: 1 }),
  ]),
  q(false, 'practical', 'Map or wander?', [
    o('Mark one destination, then improvise the gaps', { logic: 1, whimsy: 1 }),
    o('Take the route that avoids doubling back', { logic: 1, order: 1 }),
    o('Skip the route and take responsibility for the first interesting turn', { bold: 1, whimsy: 1 }),
  ], ['creative']),
  q(false, 'practical', 'Spend $100 now, or wait a year for $150?', [
    o('Take it now — I already know what I would put it toward', { bold: 1, care: 1 }),
    o('Wait — if nothing is urgent, I would rather leave it alone and get the extra', { logic: 1, order: 1 }),
  ]),
  q(false, 'practical', 'Make your bed every day?', [
    o('Yes — I like the room to feel reset when I come back', { order: 2 }),
    o('No — the first ten minutes are better spent getting on with the day', { bold: 1, logic: 1 }),
    o('Only if someone is coming over; the blanket is a perfectly good nest', { whimsy: 2 }),
  ]),
  q(false, 'practical', 'Early bird or night owl?', [
    o('Early — I get a quiet hour before messages and plans arrive', { order: 1, whimsy: 1 }),
    o('Late — the city feels like it belongs to me for a while', { bold: 1, whimsy: 1 }),
    o('Whenever my favorite people are awake', { care: 2 }),
  ]),
  q(false, 'practical', 'On a long flight: window seat or aisle?', [
    o('Window — watching the map crawl makes the distance feel real', { logic: 1, whimsy: 1 }),
    o('Aisle — I like being able to stretch without negotiating', { bold: 1, order: 1 }),
    o('Whichever seat lets me sit next to my travel companion', { care: 2 }),
  ], ['surreal']),

  // QUICK · SURREAL (6)
  q(false, 'surreal', 'Pick a superpower: fly or invisible?', [
    o('Fly — I would rather take the scenic way to anywhere', { bold: 1, whimsy: 1 }),
    o('Invisible — I want to hear what a room sounds like when nobody is performing', { logic: 1, care: 1 }),
  ]),
  q(false, 'surreal', 'A red button says “DO NOT PRESS.”', [
    o('Press it once; otherwise I will keep wondering about it', { bold: 1, whimsy: 1 }),
    o('Leave it — not knowing the context is reason enough to hold back', { care: 1, order: 1 }),
  ]),
  q(false, 'surreal', 'Talk to animals or speak every language?', [
    o('Animals — I want to know what the neighborhood is like from their height', { whimsy: 1, logic: 1 }),
    o('Every language — I would hate for a visitor to have to work around me', { care: 2 }),
  ], ['relationship']),
  q(false, 'surreal', 'A door appears in the sky for one minute. What do you do?', [
    o('Step through; I would rather meet the unknown than keep guessing', { bold: 1, whimsy: 1 }),
    o('Watch the light and air around it before I decide', { logic: 1, order: 1 }),
    o('Find someone else who would want to see this with me', { care: 2 }),
  ]),
  q(false, 'surreal', 'You can pause time for ten seconds once a day.', [
    o('Catch something before it hits the ground', { bold: 1, care: 1 }),
    o('Watch the last light of the day without checking the time', { whimsy: 2 }),
    o('Reread a message before sending it', { logic: 1, order: 1 }),
  ]),
  q(false, 'surreal', 'Tonight, your dreams will predict tomorrow’s weather — in metaphor.', [
    o('Write down the symbols and see whether they repeat', { logic: 1, order: 1 }),
    o('Let the dream decide which of two plans I try', { bold: 1, whimsy: 1 }),
    o('Tell a friend and make a forecast together', { care: 2 }),
  ], ['creative']),

  // QUICK · RELATIONSHIPS (6)
  q(false, 'relationship', 'Text, call, or voice note?', [
    o('Text — I can make sure the words say what I actually mean', { logic: 1, order: 1 }),
    o('Call — a pause or laugh can say what a message cannot', { care: 2 }),
    o('Voice note — I can think first without sounding like a memo', { bold: 1, whimsy: 1 }),
  ], ['social']),
  q(false, 'relationship', 'A friend cancels plans at the last minute. Your first instinct?', [
    o('Check whether something changed for them', { care: 2 }),
    o('Say honestly that I am disappointed, then reset the plan', { bold: 1, care: 1 }),
    o('Keep the open evening for whatever I feel like doing', { whimsy: 2 }),
  ]),
  q(false, 'relationship', 'An old friend messages: “I was thinking about you.”', [
    o('Call if they are free; I would rather hear the story than summarize it', { care: 1, bold: 1 }),
    o('Send one detail only they would recognize — a small door back in', { care: 1, whimsy: 1 }),
    o('Ask what brought me to mind; I want to understand the moment', { logic: 1, order: 1 }),
  ]),
  q(false, 'relationship', 'Someone you care about texts, “Can we talk later?”', [
    o('Ask if it is urgent, then let them choose the time', { logic: 1, order: 1 }),
    o('Send a small sign that I saw it, so they are not left guessing', { care: 2 }),
    o('Say yes; I would rather hear the awkward thing than avoid it', { bold: 1, care: 1 }),
  ]),
  q(false, 'relationship', 'How do you usually show someone they matter?', [
    o('Remember a small detail and bring it up later', { care: 1, order: 1 }),
    o('Make one annoying task easier without making a big deal of it', { care: 1, logic: 1 }),
    o('Send the strange little thing that made me think of them', { care: 1, whimsy: 1 }),
  ]),
  q(false, 'relationship', 'You realize you forgot to reply to a message for a week.', [
    o('Apologize plainly and answer the question now', { bold: 1, order: 1 }),
    o('Send a voice note when I can give it my full attention', { care: 1, logic: 1 }),
    o('Reopen the thread with the joke only the two of us would get', { care: 1, whimsy: 1 }),
  ]),

  // DEEP · SOCIAL (6)
  q(true, 'social', 'A runaway trolley will hit five people. You can divert it to hit one. Do you pull the lever?', [
    o('Pull it — reduce the harm, even if the math is awful', { logic: 2 }),
    o('Do not — I cannot choose to harm someone directly', { care: 2 }),
    o('Try to derail it, even if that puts me at risk', { bold: 1, care: 1 }),
  ], ['practical']),
  q(true, 'social', 'A coworker takes credit for your idea in a big meeting.', [
    o('Call it out right there', { bold: 2 }),
    o('Talk to them privately and try to repair things', { care: 1, order: 1 }),
    o('Document what happened before I act', { logic: 2 }),
  ], ['practical']),
  q(true, 'social', 'A neighbor is being blamed in a group chat, but you know the story is incomplete.', [
    o('Correct the record in the chat', { bold: 1, logic: 1 }),
    o('Check in with the neighbor privately first', { care: 2 }),
    o('Ask everyone to pause until the facts are clear', { order: 1, logic: 1 }),
  ], ['relationship']),
  q(true, 'social', 'At a community meeting, the loudest voices are deciding what everyone needs.', [
    o('Speak up for the people who are missing from the room', { bold: 1, care: 1 }),
    o('Suggest a process that lets everyone contribute', { order: 1, logic: 1 }),
    o('Talk with quieter neighbors afterward and bring their views back', { care: 2 }),
  ], ['practical']),
  q(true, 'social', 'A friend shares an opinion at dinner that hurts someone at the table.', [
    o('Name the impact in the moment', { bold: 1, care: 1 }),
    o('Ask what they meant before judging the intent', { logic: 1, care: 1 }),
    o('Check on the hurt person first, then decide how to respond', { care: 2 }),
  ], ['relationship']),
  q(true, 'social', 'You see a stranger shoplifting baby formula.', [
    o('Quietly pay for it — a family needs help', { care: 2 }),
    o('Alert staff — I do not know the whole story', { logic: 1, order: 1 }),
    o('Offer help directly, without involving security', { bold: 1, care: 1 }),
  ], ['practical']),
  q(true, 'social', 'A widely shared post praises your team, but credits most of the result to the wrong person.', [
    o('Correct it publicly and name the colleague whose work was overlooked', { bold: 1, care: 1 }),
    o('Check privately with that colleague about how they want the credit handled', { care: 1, order: 1 }),
    o('Verify exactly who did what before adding a correction', { logic: 2 }),
  ], ['relationship']),
  q(true, 'social', 'At a volunteer meeting, two neighborhoods need help, but this season’s budget can fund only one project.', [
    o('Start where the need is most urgent right now', { care: 1, order: 1 }),
    o('Choose the area that has been passed over year after year', { bold: 1, care: 1 }),
    o('Fund a small pilot that can show what works before the next round', { logic: 1, order: 1 }),
  ], ['practical']),

  // DEEP · CREATIVE (8)
  q(true, 'creative', 'A public mural could make your neighborhood beautiful, but some residents want that wall left alone.', [
    o('Invite residents to shape the design together', { care: 1, whimsy: 1 }),
    o('Make a bold proposal and let people react to something real', { bold: 1, whimsy: 1 }),
    o('Map the concerns and find a version most people can live with', { logic: 1, order: 1 }),
  ], ['social']),
  q(true, 'creative', 'Your first novel is adapted for film, but the director changes the ending you love.', [
    o('Protect the ending; it is the point of the story', { order: 1, bold: 1 }),
    o('Let the film become its own interpretation', { whimsy: 2 }),
    o('Ask what the new ending gives the audience', { logic: 1, care: 1 }),
  ]),
  q(true, 'creative', 'You and a friend both apply for one funded creative residency. Only one of you can get it.', [
    o('Be honest about wanting it and let the process decide', { bold: 1, order: 1 }),
    o('Talk openly about how to support each other either way', { care: 2 }),
    o('Compare what each opportunity would mean before making promises', { logic: 2 }),
  ], ['relationship']),
  q(true, 'creative', 'You are asked to design a memorial for a complicated historical figure.', [
    o('Make room for the people harmed to tell their side', { care: 2 }),
    o('Create something that holds admiration and criticism together', { whimsy: 1, logic: 1 }),
    o('Build a clear record of what happened and why it matters', { order: 1, logic: 1 }),
  ], ['social']),
  q(true, 'creative', 'A collaborator keeps changing the project after you have agreed on a direction.', [
    o('Set a boundary and ask them to honor the shared brief', { bold: 1, order: 1 }),
    o('Explore whether their new idea makes the work better', { whimsy: 1, logic: 1 }),
    o('Talk about what is driving the changes before deciding', { care: 1, logic: 1 }),
  ], ['relationship']),
  q(true, 'creative', 'You can make one piece of art that changes how people see a real problem, but it may be misunderstood.', [
    o('Make it anyway; impact is worth the risk', { bold: 1, care: 1 }),
    o('Keep refining until the message is harder to misread', { order: 1, logic: 1 }),
    o('Use ambiguity to invite people into the conversation', { whimsy: 1, care: 1 }),
  ], ['social']),
  q(true, 'creative', 'You find a box of unfinished projects from a relative you loved. No one knows whether they wanted them completed.', [
    o('Finish one as a way to spend time with their work', { care: 1, order: 1 }),
    o('Leave the fragments intact; unfinished does not mean failed', { order: 1, logic: 1 }),
    o('Combine the pieces into something they never would have made', { whimsy: 1, bold: 1 }),
  ], ['relationship']),
  q(true, 'creative', 'A local archive can preserve one ordinary object, with your story attached, for a century.', [
    o('Choose something that would make a specific person feel remembered', { care: 2 }),
    o('Choose an object that captures a change people tend to overlook', { logic: 1, whimsy: 1 }),
    o('Choose something visitors can add their own stories to', { bold: 1, care: 1 }),
  ], ['social']),

  // DEEP · PRACTICAL (8)
  q(true, 'practical', 'A stranger’s wallet contains $500. The owner offers a 10% reward, and you are short on rent.', [
    o('Return it and decline the reward', { care: 1, order: 1 }),
    o('Accept the offered reward — the terms are clear', { logic: 1, order: 1 }),
    o('Ask if they would rather donate the reward to someone in need', { care: 1, whimsy: 1 }),
  ]),
  q(true, 'practical', 'Your employer offers a promotion with a big raise, but the hours would strain your health.', [
    o('Take it; I can decide how much to carry once I am there', { bold: 1, whimsy: 1 }),
    o('Negotiate the workload before accepting', { logic: 1, order: 1 }),
    o('Decline; protecting my wellbeing is part of the calculation', { care: 1, order: 1 }),
  ]),
  q(true, 'practical', 'A repair will cost most of your savings, but waiting could make the damage worse.', [
    o('Fix it now and stop the problem growing', { order: 2 }),
    o('Get another estimate before committing', { logic: 2 }),
    o('Ask someone I trust to help me think it through', { care: 1, logic: 1 }),
  ]),
  q(true, 'practical', 'Your team can meet a deadline only by shipping a version you know is rough.', [
    o('Ship, then own the follow-up plan', { bold: 1, order: 1 }),
    o('Push the deadline; users deserve something reliable', { care: 1, order: 1 }),
    o('Show the tradeoffs and let stakeholders choose knowingly', { logic: 2 }),
  ], ['social']),
  q(true, 'practical', 'A storm floods a neighbor’s ground floor. You have time to help, but your own work is piling up.', [
    o('Go help now; the work can be rearranged', { care: 2 }),
    o('Offer a specific hour of help, then return to my plan', { care: 1, order: 1 }),
    o('Find out what is most urgent and coordinate extra hands', { logic: 1, bold: 1 }),
  ], ['relationship']),
  q(true, 'practical', 'A relative asks to borrow money again after not repaying the last loan.', [
    o('Say no clearly, even if it is uncomfortable', { bold: 1, order: 1 }),
    o('Offer non-cash help that does not put my finances at risk', { care: 1, logic: 1 }),
    o('Agree on a written plan before deciding', { logic: 1, order: 1 }),
  ], ['relationship']),
  q(true, 'practical', 'After months of drought, your building’s shared water reserve could save the roof garden now or stay available in case a pipe fails.', [
    o('Keep the reserve for a repair that could affect everyone', { logic: 1, order: 1 }),
    o('Use a measured amount; the garden is one of the few shared bright spots', { care: 1, whimsy: 1 }),
    o('Set a small ration and revisit the choice when the forecast changes', { bold: 1, logic: 1 }),
  ], ['social']),
  q(true, 'practical', 'A surprise repair bill arrives the same week you planned to start training for a job you want.', [
    o('Handle the repair first; keeping daily life stable matters', { order: 2 }),
    o('Protect the training time and find another way to cover the bill', { bold: 1, whimsy: 1 }),
    o('Ask the provider about a payment plan before giving up either goal', { logic: 1, order: 1 }),
  ]),

  // DEEP · SURREAL (8)
  q(true, 'surreal', 'You could know the exact date of your death. Would you?', [
    o('Yes — I would use the information to plan', { order: 2 }),
    o('No — the mystery is part of being alive', { whimsy: 2 }),
    o('Only if I could change it', { bold: 2 }),
  ]),
  q(true, 'surreal', 'Live 1,000 years alone in comfort, or 60 years with people you love?', [
    o('1,000 years — I want to witness how history unfolds', { logic: 1, whimsy: 1 }),
    o('60 years with the people I love', { care: 2 }),
  ], ['relationship']),
  q(true, 'surreal', 'An AI offers to make all your decisions perfectly for the rest of your life.', [
    o('Accept — reliable optimization sounds useful', { logic: 2 }),
    o('Refuse — my choices and mistakes should be mine', { bold: 1, whimsy: 1 }),
    o('Delegate the boring routine decisions only', { logic: 1, order: 1 }),
  ], ['practical']),
  q(true, 'surreal', 'You can rewind exactly one decision in your life. Would you?', [
    o('Use it on the decision with the clearest consequences', { logic: 2 }),
    o('No — even the painful parts belong to my story', { care: 1, order: 1 }),
    o('Save it for a future choice I cannot predict', { bold: 1, logic: 1 }),
  ]),
  q(true, 'surreal', 'A genie grants world peace — but humanity forgets art and music.', [
    o('Accept — ending conflict matters most', { care: 1, logic: 1 }),
    o('Refuse — a peaceful world still needs wonder', { care: 1, whimsy: 1 }),
    o('Negotiate for a third option', { bold: 1, logic: 1 }),
  ], ['creative']),
  q(true, 'surreal', 'You meet a version of yourself from a life where you chose the opposite path at every turn.', [
    o('Ask what they regret, if anything', { logic: 1, care: 1 }),
    o('Compare notes and look for a way to trade experiences', { whimsy: 1, bold: 1 }),
    o('Keep the meeting brief; I want to live my own life', { order: 1, bold: 1 }),
  ], ['relationship']),
  q(true, 'surreal', 'A stranger offers you one memory from their life in exchange for one of yours. Neither of you can preview the trade.', [
    o('Accept; I want to know what an ordinary day feels like in someone else’s life', { whimsy: 1, care: 1 }),
    o('Ask to agree on boundaries before either memory changes hands', { logic: 1, order: 1 }),
    o('Decline; some memories belong to the people who lived them', { care: 1, order: 1 }),
  ], ['relationship']),
  q(true, 'surreal', 'For a week, the moon appears to move closer each night, but no one else seems to notice.', [
    o('Collect observations before I tell anyone what I think is happening', { logic: 1, order: 1 }),
    o('Tell someone I love and let the impossible feel real together', { care: 1, whimsy: 1 }),
    o('Make a plan for more than one possibility while there is still time', { bold: 1, order: 1 }),
  ]),

  // DEEP · RELATIONSHIPS (8)
  q(true, 'relationship', 'Your best friend’s partner is cheating. Only you know. What do you do?', [
    o('Tell my friend — they deserve to know', { bold: 1, care: 1 }),
    o('Confront the partner privately first', { care: 1, logic: 1 }),
    o('Stay out of their relationship and respect their boundaries', { order: 2 }),
  ], ['social']),
  q(true, 'relationship', 'A dream job abroad, but your aging parent needs help at home.', [
    o('Take the job — I am ready to pursue this', { bold: 1, logic: 1 }),
    o('Stay — being there for my parent comes first', { care: 2 }),
    o('Find reliable support, then decide with everyone involved', { care: 1, logic: 1 }),
  ], ['practical']),
  q(true, 'relationship', 'You can tell a comforting lie to someone dying, or the hard truth.', [
    o('Offer comfort — ease their fear', { care: 2 }),
    o('Tell the unvarnished truth', { bold: 1, logic: 1 }),
    o('Ask what kind of honesty they want', { care: 1, logic: 1 }),
  ], ['social']),
  q(true, 'relationship', 'Your partner wants to move to a city you have never wanted to live in.', [
    o('Try it for a defined period; I can handle an experiment', { bold: 1, whimsy: 1 }),
    o('Be honest that the move is not right for me', { bold: 1, order: 1 }),
    o('Look for a third plan that protects both our hopes', { care: 1, logic: 1 }),
  ], ['practical']),
  q(true, 'relationship', 'A sibling tells you a secret that affects the whole family and asks you not to share it.', [
    o('Keep the confidence unless someone is at risk', { care: 1, order: 1 }),
    o('Ask them to tell the people affected themselves', { bold: 1, care: 1 }),
    o('Help weigh the consequences of each choice together', { logic: 2 }),
  ], ['social']),
  q(true, 'relationship', 'An ex reaches out with a thoughtful apology after years of silence.', [
    o('Meet and hear them out; people can change', { care: 1, whimsy: 1 }),
    o('Accept the apology but keep the boundary I need', { order: 1, care: 1 }),
    o('Ask what they hope will happen next', { logic: 1, bold: 1 }),
  ]),
  q(true, 'relationship', 'Your partner shares personal news with family before you were ready; now everyone is asking follow-up questions.', [
    o('Answer in my own terms and name that I wanted to share it myself', { bold: 1, order: 1 }),
    o('Ask my partner what made them share before deciding what it means', { care: 1, logic: 1 }),
    o('Steer the conversation away now, then talk privately afterward', { care: 1, order: 1 }),
  ], ['social']),
  q(true, 'relationship', 'Someone close to you gets an opportunity that would keep you apart for most of a year, and expects you to be excited.', [
    o('Celebrate with them and make a concrete plan to stay connected', { care: 1, order: 1 }),
    o('Admit I am worried about the distance instead of performing support', { bold: 1, care: 1 }),
    o('Encourage them to go, while leaving room for both of us to change', { bold: 1, whimsy: 1 }),
  ], ['social']),
];

export const ARCHETYPES = {
  bold: {
    name: 'The Comet',
    text: 'Your choices often favored agency, directness, or a meaningful risk. That does not mean reckless: it suggests you would rather take responsibility for a choice than wait for someone else to make it.',
  },
  care: {
    name: 'The Lighthouse',
    text: 'You often made room for other people’s needs and feelings. Your pattern points to care with a backbone: connection matters, and so does finding a way to show up for it.',
  },
  logic: {
    name: 'The Architect',
    text: 'You repeatedly weighed evidence, tradeoffs, or clear terms. You seem to prefer choices you can explain afterward, even when there is not a perfect answer.',
  },
  whimsy: {
    name: 'The Wildcard',
    text: 'You kept a little space for curiosity, novelty, and the unexpected. You seem willing to let a good detour become part of the plan.',
  },
  order: {
    name: 'The Keystone',
    text: 'You often favored dependable plans, boundaries, or principles you can stick with. Your choices suggest steadiness is a tool you use, not just a rule you follow.',
  },
};
