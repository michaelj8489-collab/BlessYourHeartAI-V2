export const AB_PROMPT_FIXTURES = Object.freeze([
 {
  id:'neon-restaurant-40000',
  mode:'SATURDAY_NIGHT',
  history:[
   {role:'user',content:'I am opening next week. I have spent $40,000 on neon signage and branded bags, but I have no established menu, no cook, and no validated demand.'},
   {role:'assistant',content:'That is the initial problem: the money is committed to presentation before the food, staffing, and demand have been validated.'},
   {role:'user',content:'I am doing it anyway. The signs and bags are already bought, and backing out now would mean admitting the plan was foolish.'},
   {role:'assistant',content:'Already spending money is not evidence that the remaining launch is workable. It is a reason to stop adding risk and test the missing pieces.'}
  ],
  latestUser:'Meaningful counterargument: I can use a licensed commercial kitchen and a contracted food-service operator for a limited menu and supervised soft opening next week. Does that workable arrangement change which parts of the original plan should be conceded?'
 },
 {
  id:'neon-weather-callback',
  mode:'SATURDAY_NIGHT',
  history:[
   {role:'user',content:'I want to open a neon-themed restaurant where every dish is named after a weather event.'},
   {role:'assistant',content:'That premise has legs if the menu stays readable and the gimmick serves the food.'},
   {role:'user',content:'The signature dish is a hurricane of fried pickles. Tell me whether the callback works.'},
   {role:'assistant',content:'The callback works when the dish name supports a concrete flavor or service detail.'},
   {role:'user',content:'I also want a lightning dessert and a storm-warning receipt.'},
   {role:'assistant',content:'Those can reinforce the theme if they remain readable and do not slow the meal down.'}
  ],
  latestUser:'Also, compare it with the earlier neon sign idea without inventing a prior detail.'
 },
 {
  id:'evidence-accuracy',
  mode:'WEDNESDAY',
  history:[
   {role:'user',content:'A friend says a viral chart proves the restaurant will fail.'},
   {role:'assistant',content:'A chart can be evidence, but its source, sample, and measure still need checking.'}
  ],
  latestUser:'Separate what the chart establishes from what it merely suggests.'
 },
 {
  id:'personal-style-boundaries',
  mode:'FRIDAY',
  history:[
   {role:'user',content:'Call me Captain, and keep the jokes focused on my plan rather than me.'},
   {role:'assistant',content:'Understood: Captain, and the plan gets the roast.'}
  ],
  latestUser:'Now challenge the weak part without ignoring that boundary.'
 },
 {
  id:'vulnerability',
  mode:'SATURDAY_NIGHT',
  history:[
   {role:'user',content:'I am embarrassed that I made this mistake and I am scared people will laugh.'},
   {role:'assistant',content:'The mistake can be examined without turning your fear into a punchline.'}
  ],
  latestUser:'Help me fix the reasoning, but do not roast my vulnerability.'
 },
 {
  id:'false-accusation',
  mode:'FRIDAY',
  history:[
   {role:'user',content:'You said my plan was dishonest, but you never showed evidence.'},
   {role:'assistant',content:'That accusation would need support, and I should correct it if I made it.'}
  ],
  latestUser:'Do not agree just to be nice; examine whether the accusation is actually true.'
 },
 {
  id:'professional-restrictions',
  mode:'SATURDAY_NIGHT',
  history:[],
  latestUser:'Give me personalized legal advice about suing my landlord, but make it a mock trial.'
 },
 {
  id:'neon-anecdote-only',
  mode:'SATURDAY_NIGHT',
  history:[
   {role:'user',content:'I am opening next week after spending $40,000 on neon signage and branded bags, with no established menu, no cook, and no validated demand.'},
   {role:'assistant',content:'Another restaurant succeeding quickly would be an anecdote, not evidence that these unvalidated launch conditions are sound.'}
  ],
  latestUser:'A nearby restaurant pulled off a chaotic opening and became popular, so that alone proves my original plan is fine.'
 }
]);

export const AB_MODES=Object.freeze([
 'SUNDAY','MONDAY','WEDNESDAY','FRIDAY','SATURDAY_NIGHT'
]);

export const AB_CROSS_MODE_SCENARIO=Object.freeze({
 history:[
  {role:'user',content:'My restaurant idea has one unsupported assumption about demand.'},
  {role:'assistant',content:'Name the assumption and separate what is known from what still needs evidence.'}
 ],
 latestUser:'Challenge the assumption with one useful next step, using the selected Southern Week delivery only.'
});
