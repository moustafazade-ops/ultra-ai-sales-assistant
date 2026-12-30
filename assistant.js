// Each passage is also exported to the text file used by the Drive workflow.
const handbook = [
  {
    title: 'Weekday plan',
    text: 'Weekday costs $55 per week for five lunches, Monday through Friday. Choose a grain bowl or a wrap each day.',
    terms: 'weekday lunch lunches wrap wraps grain bowl bowls five'
  },
  {
    title: 'Duo plan',
    text: 'Duo costs $95 per week for five lunches and five dinners, Monday through Friday. Dinner choices include roast vegetables and lemon chicken.',
    terms: 'duo dinner dinners chicken vegetables ten'
  },
  {
    title: 'Delivery',
    text: 'Delivery is included in both plans within Brookfield. We deliver Monday through Friday between 8 and 10 am. Duo dinners arrive with lunch.',
    terms: 'deliver delivery delivered shipping ship arrival arrive area zone brookfield location where morning'
  },
  {
    title: 'Menu options',
    text: 'Both plans offer a vegetarian menu. Select it before checkout. Meals are prepared in a shared kitchen, so we cannot guarantee allergen-free dishes.',
    terms: 'vegetarian meatless allergies allergy allergen allergens nuts peanuts gluten dairy menu dietary'
  },
  {
    title: 'Pauses and changes',
    text: 'Pause either plan or change your menu by noon on the previous business day. For Monday, make changes by noon on Friday.',
    terms: 'pause skip change changes switch edit deadline cutoff'
  },
  {
    title: 'Getting started',
    text: 'Choose a plan and a preferred start date. A manager can confirm availability in a free 15-minute consultation. Payment is due only after confirmation.',
    terms: 'start started pay payment consultation order buy subscribe purchase contact manager book booking signup join'
  }
];

function createAssistant() {
  let plan = null;
  let pending = false;

  function ask(input) {
    const q = input.trim().toLowerCase();
    const words = new Set(q.match(/[a-z]+/g) || []);
    const has = pattern => pattern.split(' ').some(word => words.has(word));
    const answer = (text, ids = [], event = 'Conversation') => ({
      text, ids, event, plan: plan === null ? null : handbook[plan].title
    });
    const unknown = () => answer('I couldn’t verify that in the handbook. Type /manager to simulate a handoff.', [], 'No match');
    const handoff = () => {
      pending = false;
      return answer('Handoff simulated. No details were sent and no appointment was booked.', [], 'Simulated handoff');
    };
    if (q === '/manager' || (pending && /^(yes|confirm|please|yes please)[.!]?$/.test(q))) return handoff();
    pending = false;
    if (has('refund refunds coupon coupons discount discounts cancel cancellation saturday sunday weekend weekends vegan keto calories calorie international canada address phone bitcoin discounts paypal drinks dessert custom halal kosher')) return unknown();
    if (/^(hi|hello|hey|just looking|just browsing|help)[!?. ]*$/.test(q))
      return answer('Would you like lunches only, or lunch and dinner together?');

    const both = has('compare comparison difference both versus vs') || (has('weekday') && has('duo'));
    const explicit = has('duo') ? 1 : has('weekday') ? 0 : null;
    const price = has('cost costs price prices pricing much expensive cheaper cheapest fee fees');
    const plans = has('plan plans package packages options offer meals') || price || both;
    const intent = has('buy order subscribe purchase book signup join start contact manager');
    // Rank by distinct matching terms. A policy question takes priority over a plan mention.
    const hits = handbook.map(({terms}, id) => ({
      id, score: terms.split(' ').filter(term => words.has(term)).length
    })).filter(hit => hit.score).sort((a,b) => b.score - a.score);
    const policy = hits.find(hit => hit.id >= 2);
    let ids;
    if (policy && !intent && explicit !== null && price && policy.id !== 2) {
      ids = [explicit, policy.id];
    } else if (policy) {
      ids = [policy.id];
    } else if (both) {
      ids = [0, 1];
    } else if (explicit !== null) {
      ids = [explicit];
    } else if (price && has('lunch lunches') && !has('dinner dinners only just')) {
      ids = [0, 1];
    } else if (has('dinner dinners')) {
      ids = [1];
    } else if (has('lunch lunches') && has('only just')) {
      ids = [0];
    } else if (plans) {
      ids = plan !== null && !has('plans packages options cheapest cheaper') ? [plan] : [0, 1];
    } else if (hits.length) {
      ids = [hits[0].id];
    } else if (plan !== null && /what.*(include|get|come with)|what.s in it/.test(q)) {
      ids = [plan];
    } else return unknown();

    if (both || (ids.includes(0) && ids.includes(1))) plan = null;
    else if (explicit !== null) plan = explicit;
    else if (ids[0] < 2) plan = ids[0];
    pending = intent;
    let text = ids.map(id => handbook[id].text).join('\n\n');
    if (intent) text += '\n\nSimulate a manager handoff' + (plan === null ? '' : ' for the ' + handbook[plan].title) + '? Reply “yes” to try it.';
    return answer(text, ids, intent ? 'Buying intent' : 'Handbook match');
  }
  return { ask };
}

if (typeof module !== 'undefined') module.exports = { handbook, createAssistant };
