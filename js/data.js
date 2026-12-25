'use strict';
/* Nagar: everything that is content rather than code. Buildings, localities, names, messages, goals, events. */
(function () {
const G = globalThis.G, D = G.D = {};
D.N = 128;                     // the map is N x N plots
D.DX = [0, 1, 0, -1];          // directions: 0 north, 1 east, 2 south, 3 west
D.DZ = [-1, 0, 1, 0];
D.TICK = 0.1;                  // hours of city time per simulation tick
D.MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ---------- Buildings ---------- */
const B = D.B = []; D.T = {};
const add = (k, o) => { o.k = k; o.id = B.length; o.w = o.w || 1; o.h = o.h || 1; o.at = o.at || 0; o.jobs = o.jobs || 0; B.push(o); D.T[k] = o.id; };

add('none', { n: '' });
add('home', { n: 'Homes', zone: 1 });
add('shop', { n: 'Bazaar', zone: 2 });
add('work', { n: 'Industry', zone: 3 });

add('bore', { n: 'Borewell', cat: 'supply', cost: 70000, up: 2000, svc: 'water', cap: 350, reach: 16, jobs: 1, d: 'A small pump. Water for about 350 people.' });
add('tanki', { n: 'Water tower', cat: 'supply', cost: 240000, up: 8000, svc: 'water', cap: 2000, reach: 32, jobs: 3, at: 150, d: 'The big tanki. Water for 2,000 people.' });
add('wworks', { n: 'Waterworks', cat: 'supply', w: 2, h: 2, cost: 1300000, up: 34000, svc: 'water', cap: 10000, reach: 80, jobs: 14, at: 2500, near: 'river', d: 'Draws from the Ganga. A dirty river cuts its output.' });
add('sub', { n: 'Grid substation', cat: 'supply', cost: 260000, up: 15000, mw: 4, jobs: 4, d: 'Buys 4 MW from the state grid.' });
add('solar', { n: 'Solar field', cat: 'supply', w: 2, h: 2, cost: 850000, up: 5000, mw: 4, jobs: 3, at: 800, d: 'Clean 4 MW. Weaker in fog and rain.' });
add('thermal', { n: 'Power house', cat: 'supply', w: 3, h: 3, cost: 3000000, up: 80000, mw: 30, jobs: 60, at: 4000, pol: 60, d: '30 MW of coal power. Very bad air around it.' });
add('safai', { n: 'Safai depot', cat: 'supply', cost: 210000, up: 12000, svc: 'safai', cap: 3000, reach: 34, jobs: 12, at: 300, d: 'Garbage rounds for 3,000 people.' });
add('stp', { n: 'Sewage plant', cat: 'supply', w: 2, h: 2, cost: 900000, up: 26000, treatS: 4000, jobs: 10, at: 1000, d: 'Cleans the drains of 4,000 people before they reach the Ganga.' });
add('etp', { n: 'Effluent plant', cat: 'supply', cost: 360000, up: 11000, treatI: 260, jobs: 6, at: 600, d: 'Cleans the waste of 260 mill and tannery jobs.' });

add('clinic', { n: 'Clinic', cat: 'care', cost: 240000, up: 13000, svc: 'health', cap: 1600, reach: 24, jobs: 8, at: 200, d: 'Care for 1,600 people, up to 24 minutes away.' });
add('hosp', { n: 'Hospital', cat: 'care', w: 2, h: 2, cost: 1400000, up: 60000, svc: 'health', cap: 10000, reach: 55, jobs: 70, at: 3000, d: 'Care for 10,000 people across a wide area.' });
add('school', { n: 'School', cat: 'care', w: 2, h: 1, cost: 320000, up: 15000, svc: 'school', cap: 2000, reach: 22, jobs: 16, at: 250, d: 'Classes for the children of 2,000 residents.' });
add('college', { n: 'College', cat: 'care', w: 2, h: 2, cost: 1200000, up: 48000, svc: 'school', cap: 9000, reach: 50, jobs: 50, at: 3500, val: [8, 7], d: 'Serves 9,000 residents and lifts nearby land.' });
add('chowki', { n: 'Police chowki', cat: 'care', cost: 180000, up: 10000, svc: 'safety', cap: 2600, reach: 26, jobs: 8, at: 400, d: 'Keeps watch over 2,600 people.' });
add('thana', { n: 'Thana', cat: 'care', w: 2, h: 1, cost: 800000, up: 38000, svc: 'safety', cap: 11000, reach: 55, jobs: 40, at: 4000, d: 'A full police station for 11,000 people.' });
add('fire', { n: 'Fire station', cat: 'care', w: 2, h: 1, cost: 460000, up: 21000, svc: 'fire', cap: 9000, reach: 40, jobs: 16, at: 700, d: 'Engines reach by road, so traffic matters.' });
add('gau', { n: 'Gaushala', cat: 'care', w: 2, h: 1, cost: 200000, up: 8000, cows: 12, jobs: 5, at: 500, d: 'Shelter for 12 stray cows, so roads move.' });

add('depot', { n: 'Bus depot', cat: 'transit', w: 2, h: 1, cost: 450000, up: 20000, bus: 1500, jobs: 24, at: 500, d: 'Buses for 1,500 riders a day. Needs bus stops.' });

add('park', { n: 'Mohalla park', cat: 'places', cost: 45000, up: 1000, val: [11, 5], d: 'Shade, benches, evening gossip.' });
add('garden', { n: 'Garden', cat: 'places', w: 2, h: 2, cost: 200000, up: 4000, val: [18, 8], jobs: 2, at: 500, d: 'Fountain and flower beds. Lifts a whole locality.' });
add('maidan', { n: 'Cricket maidan', cat: 'places', w: 2, h: 2, cost: 160000, up: 2000, val: [13, 8], at: 350, d: 'Open ground. Somebody is always batting.' });
add('mandir', { n: 'Mandir', cat: 'places', cost: 400000, up: 3000, val: [11, 8], com: 1, jobs: 2, at: 300, d: 'Community place. Calms a wide area.' });
add('masjid', { n: 'Masjid', cat: 'places', cost: 400000, up: 3000, val: [11, 8], com: 1, jobs: 2, at: 300, d: 'Community place. Calms a wide area.' });
add('gurudwara', { n: 'Gurudwara', cat: 'places', cost: 400000, up: 3000, val: [11, 8], com: 1, jobs: 2, at: 300, d: 'Community place. Calms a wide area.' });
add('church', { n: 'Church', cat: 'places', cost: 400000, up: 3000, val: [11, 8], com: 1, jobs: 2, at: 300, d: 'Community place. Calms a wide area.' });
add('chaat', { n: 'Food street', cat: 'places', w: 2, h: 1, cost: 300000, up: 4000, val: [9, 7], jobs: 14, trade: 1.25, at: 700, d: 'Chaat, kulfi, crowds. Shops nearby earn 25% more.' });
add('ghanta', { n: 'Clock tower', cat: 'places', cost: 350000, up: 2000, val: [15, 9], uniq: 1, at: 900, d: 'Ghanta Ghar. One per city, seen from everywhere.' });
add('mill', { n: 'Red mill museum', cat: 'places', w: 3, h: 2, cost: 1600000, up: 14000, val: [18, 11], tour: 260, uniq: 1, jobs: 20, at: 2500, d: 'An old brick mill restored. Brings visitors.' });
add('zoo', { n: 'Forest and zoo', cat: 'places', w: 4, h: 4, cost: 2200000, up: 30000, val: [24, 13], tour: 420, clean: 26, uniq: 1, jobs: 30, at: 3500, d: 'A forest inside the city. Cleans the air around it.' });
add('stadium', { n: 'Stadium', cat: 'places', w: 4, h: 3, cost: 2800000, up: 40000, val: [16, 12], tour: 700, uniq: 1, jobs: 40, at: 5000, d: 'Match days fill the bazaar, and the roads.' });
add('gol', { n: 'Round mall', cat: 'places', w: 3, h: 3, cost: 3400000, up: 30000, val: [18, 10], tour: 380, uniq: 1, jobs: 260, trade: 1.1, at: 7000, d: 'A glowing drum of shops. 260 jobs.' });
add('inst', { n: 'Institute', cat: 'places', w: 3, h: 3, cost: 4000000, up: 70000, val: [20, 12], svc: 'school', cap: 20000, reach: 80, uniq: 1, jobs: 180, at: 9000, tech: 1, d: 'Engineers who cut factory pollution by a third.' });
add('station', { n: 'Kanpur Central', w: 8, h: 5, fixed: 1, jobs: 40, val: [6, 8], d: 'The reason the city is here.' });

/* Tools that are not single buildings */
D.TOOLS = {
  gali: { n: 'Gali', cat: 'roads', kind: 'road', cls: 1, cost: 2500, up: 40, d: 'Narrow lane. Cheap and quiet. Homes stay low, no buses.' },
  sadak: { n: 'Street', cat: 'roads', kind: 'road', cls: 2, cost: 6000, up: 90, d: 'Two lanes and footpaths. Allows mid-size buildings.' },
  marg: { n: 'Main road', cat: 'roads', kind: 'road', cls: 3, cost: 18000, up: 220, d: 'Four lanes, lights and a divider. Towers grow here.' },
  fly: { n: 'Flyover', cat: 'roads', kind: 'fly', lev: 1, cost: 65000, up: 600, at: 900, d: 'Drag along a road to carry traffic over its junctions, or across anything. The road below stays.' },
  tunnel: { n: 'Tunnel', cat: 'roads', kind: 'fly', lev: 2, cost: 140000, up: 900, at: 3000, d: 'Runs under houses, railway and river. Nothing above has to go.' },
  signal: { n: 'Traffic signal', cat: 'roads', kind: 'tap', cost: 90000, at: 300, d: 'Tap a junction. It handles 30% more traffic.' },
  circle: { n: 'Gol chakkar', cat: 'roads', kind: 'tap', cost: 220000, at: 1500, d: 'Tap a junction. A roundabout handles 60% more.' },
  rob: { n: 'Rail overbridge', cat: 'roads', kind: 'tap', cost: 700000, at: 1200, d: 'Tap a level crossing. No more waiting at the phatak.' },
  zR: { n: 'Homes', cat: 'zones', kind: 'zone', z: 1, cost: 1500, d: 'People build here when there are jobs and a road.' },
  zC: { n: 'Bazaar', cat: 'zones', kind: 'zone', z: 2, cost: 1500, d: 'Shops and offices. They need customers nearby.' },
  zI: { n: 'Industry', cat: 'zones', kind: 'zone', z: 3, cost: 1500, d: 'Mills and tanneries. Good jobs, dirty air and water.' },
  bund: { n: 'Embankment', cat: 'supply', kind: 'bank', v: 1, cost: 60000, at: 400, d: 'Paint along the river edge. Holds back the monsoon.' },
  ghat: { n: 'Ghat', cat: 'places', kind: 'bank', v: 2, cost: 75000, at: 250, d: 'Steps to the river. Evening lamps, happy people.' },
  trees: { n: 'Trees', cat: 'places', kind: 'brush', cost: 2000, d: 'Neem and gulmohar. Cooler streets, cleaner air.' },
  stop: { n: 'Bus stop', cat: 'transit', kind: 'tap', cost: 35000, at: 500, d: 'Tap a street. People walk five plots to a stop.' },
  metro: { n: 'Metro track', cat: 'transit', kind: 'metro', cost: 110000, up: 700, at: 5000, d: 'Runs above the road on pillars.' },
  mstn: { n: 'Metro station', cat: 'transit', kind: 'tap', cost: 800000, at: 5000, d: 'Tap a track. Takes cars off the road for eight plots around.' },
  clear: { n: 'Remove', cat: 'clear', kind: 'clear', cost: 500, d: 'Drag over anything you want gone.' }
};
D.CATS = [
  { k: 'roads', n: 'Roads', items: ['sadak', 'gali', 'marg', 'fly', 'tunnel', 'signal', 'circle', 'rob'] },
  { k: 'zones', n: 'Zones', items: ['zR', 'zC', 'zI'] },
  { k: 'supply', n: 'Supply', items: ['bore', 'sub', 'tanki', 'safai', 'etp', 'solar', 'stp', 'bund', 'wworks', 'thermal'] },
  { k: 'care', n: 'Care', items: ['clinic', 'school', 'chowki', 'gau', 'fire', 'hosp', 'college', 'thana'] },
  { k: 'transit', n: 'Transit', items: ['stop', 'depot', 'metro', 'mstn'] },
  { k: 'places', n: 'Places', items: ['trees', 'park', 'ghat', 'mandir', 'masjid', 'gurudwara', 'church', 'maidan', 'garden', 'chaat', 'ghanta', 'mill', 'zoo', 'stadium', 'gol', 'inst'] },
  { k: 'clear', n: 'Remove', items: [] }
];
/* What each level of a zone holds: people or jobs, for 1x1 (levels 1,2) and 2x2 (levels 3,4) plots */
D.CAP = [null, [0, 9, 22, 130, 290], [0, 6, 15, 95, 210], [0, 9, 20, 110, 230]];
D.LEVELN = [null,
  ['', 'House', 'Builder floors', 'Apartment block', 'Apartment tower'],
  ['', 'Corner shops', 'Market building', 'Commercial complex', 'Office tower'],
  ['', 'Workshop', 'Mill', 'Factory', 'Modern plant']];
D.ROAD = [null, { n: 'Gali', cost: 12, cap: 70, v: .55 }, { n: 'Street', cost: 8, cap: 240, v: .95 }, { n: 'Main road', cost: 5, cap: 760, v: 1.45 }];
D.FLYR = [null, { n: 'Flyover', cost: 4, cap: 620, v: 1.7 }, { n: 'Tunnel', cost: 4, cap: 620, v: 1.6 }];
/* Rules a locality can be given. c: rupees a month for each person living there */
D.RULES = [
  { k: 'lorry', n: 'No lorries', at: 400, d: 'Goods lorries go around. Roads hold 15% more and homes sleep better, but mills here earn 15% less.' },
  { k: 'car', n: 'Odd-even cars', at: 1500, d: 'One car in three stays home. People grumble if no bus or metro is near.' },
  { k: 'low', n: 'Keep it low', at: 400, d: 'Nothing grows past two floors. The old look lifts land value.' },
  { k: 'night', n: 'Night bazaar', at: 800, d: 'Shops sell 25% more. The neighbours lose some sleep.' },
  { k: 'rain', n: 'Rainwater tanks', at: 600, c: 6, d: 'Homes here need 30% less piped water.' },
  { k: 'bins', n: 'Sort the garbage', at: 600, c: 4, d: 'A third less garbage to collect.' },
  { k: 'sun', n: 'Rooftop solar', at: 1000, c: 9, d: 'Everyone here takes 35% less power.' },
  { k: 'alarm', n: 'Smoke alarms', at: 1000, c: 3, d: 'Three fires in four never start.' },
  { k: 'green', n: 'A tree at every door', at: 800, c: 7, d: 'A quarter less smoke, and prettier lanes.' }
];
D.SVC = ['water', 'health', 'school', 'safety', 'fire', 'safai'];
D.SVCN = { water: 'Water', health: 'Health', school: 'Schools', safety: 'Safety', fire: 'Fire cover', safai: 'Garbage' };

/* ---------- Kanpur, in miniature. All lines are straight or at 45 degrees. ---------- */
D.KANPUR = {
  river: [[-60, -14], [-30, -4], [-8, 4], [14, 8], [34, 12], [54, 20], [74, 30], [92, 40], [106, 50], [118, 62], [132, 74], [152, 86], [190, 100]],
  half: 6.2,
  lake: { x: 44, z: 46, w: 5, h: 2.4 },
  rail: [[[0, 82], [52, 82], [62, 72], [94, 72], [112, 90], [127, 90]], [[94, 72], [98, 68], [98, 62], [127, 33]]],
  road: [[[0, 36], [24, 36], [54, 66], [104, 66], [118, 80], [127, 80]]],
  station: [80, 67],
  forest: [32, 27, 6],
  loc: [['Civil Lines', 58, 37], ['Parade', 57, 47], ['Bada Chauraha', 65, 45], ['Phool Bagh', 77, 47], ['Birhana Road', 71, 54], ['Nayaganj', 78, 60], ['Kanpur Central', 85, 70], ['Cantt', 98, 56], ['Jajmau', 117, 74], ['Moti Jheel', 44, 46], ['Swaroop Nagar', 50, 41], ['Arya Nagar', 50, 53], ['Tilak Nagar', 41, 34], ['Nawabganj', 32, 27], ['Azad Nagar', 22, 20], ['Kakadeo', 32, 50], ['Sarvodaya Nagar', 38, 60], ['Fazalganj', 46, 71], ['Govind Nagar', 44, 88], ['Juhi', 60, 81], ['Kidwai Nagar', 74, 92], ['Naubasta', 62, 113], ['Barra', 32, 102], ['Panki', 10, 74], ['Kalyanpur', 9, 29], ['Armapur', 18, 56], ['Chakeri', 117, 110], ['Shyam Nagar', 95, 102], ['Harjinder Nagar', 98, 86], ['Lal Bangla', 111, 95], ['Shuklaganj', 104, 24], ['Gangaghat', 120, 42]]
};
D.LOCPOOL = ['Purana Ganj', 'Naya Bazaar', 'Shanti Nagar', 'Railway Colony', 'Station Road', 'Ashok Vihar', 'Gulab Bagh', 'Mill Area', 'Nadi Par', 'Company Bagh', 'Lal Kothi', 'Kisan Nagar', 'Saket Nagar', 'Vikas Nagar', 'Sadar', 'Imli Tola', 'Bargad Chowk', 'Sona Ganj', 'Phatak Paar', 'Tara Nagar', 'Neem Gali', 'Chandni Ganj', 'Doodh Mandi', 'Patang Pura'];

/* ---------- People ---------- */
D.NAMES = [
  { p: 74, m: 'Rakesh Amit Sanjay Vivek Deepak Rajesh Manoj Ankit Pankaj Suresh Ashok Nitin Rohit Gaurav Shyam Dinesh Mukesh Kapil Tarun Lalit Harish Sumit Naveen Prakash'.split(' '), f: 'Pooja Sunita Neha Anita Kavita Rekha Priya Shalini Seema Ritu Savita Komal Suman Geeta Nisha Kiran Madhu Pinki Archana Jyoti Usha Rachna Sapna Vandana'.split(' '), s: 'Verma Gupta Kumar Srivastava Mishra Yadav Pal Nigam Dixit Awasthi Rathore Shukla Katiyar Kushwaha Saxena Tiwari Bajpai Sonkar Chaurasia Trivedi'.split(' ') },
  { p: 20, m: 'Imran Salman Farhan Aslam Irfan Nadeem Shahid Arif Zubair Rizwan Faisal Javed'.split(' '), f: 'Shabana Nasreen Ayesha Rubina Farah Zainab Saba Nazia Shaheen Sana Yasmin Afreen'.split(' '), s: 'Khan Ansari Siddiqui Qureshi Ahmad Rizvi Hashmi Alam Beg Usmani'.split(' ') },
  { p: 4, m: 'Gurmeet Jaspreet Balwinder Harjeet Kuldeep Paramjeet'.split(' '), f: 'Harpreet Simran Manpreet Amrit Navneet Jasleen'.split(' '), s: 'Arora Bedi Sethi Bhatia Chadha'.split(' ') },
  { p: 2, m: 'Anthony Peter Joseph Daniel'.split(' '), f: 'Maria Rosy Grace Sarah'.split(' '), s: 'Das Wilson Lal Thomas'.split(' ') }
];
D.JOBS = {
  shop: ['Shopkeeper', 'Salesperson', 'Tailor', 'Halwai', 'Mobile repairer', 'Accountant', 'Barber', 'Pharmacist', 'Cook', 'Wholesaler', 'Jeweller', 'Cashier'],
  shopHi: ['Accountant', 'Office manager', 'Designer', 'Bank officer', 'Software tester', 'Receptionist', 'Sales manager', 'Insurance agent'],
  work: ['Leather cutter', 'Weaver', 'Machinist', 'Loader', 'Welder', 'Packer', 'Shift supervisor', 'Dyer', 'Electrician', 'Fitter'],
  health: ['Nurse', 'Doctor', 'Compounder', 'Ward assistant'], school: ['Teacher', 'Maths teacher', 'Sports teacher', 'Clerk'], safety: ['Constable', 'Sub-inspector', 'Head constable'],
  fire: ['Firefighter', 'Engine driver'], safai: ['Safai worker', 'Route supervisor'], water: ['Pump operator', 'Line fitter'], power: ['Lineman', 'Engineer'], bus: ['Bus driver', 'Conductor'],
  station: ['Station clerk', 'Coolie', 'Signalman', 'Ticket checker'], other: ['Gardener', 'Caretaker', 'Guide', 'Guard']
};
D.TRAITS = ['drinks nine cups of chai a day', 'flies kites every January', 'knows every shortcut', 'never misses a cricket match', 'feeds the street dogs', 'sings on the terrace', 'argues about samosa fillings', 'collects old coins', 'walks by the river at dawn', 'is always ten minutes late', 'grows tomatoes on the roof', 'reads the whole newspaper', 'plays carrom for hours', 'can fix any radio', 'is saving for a scooter', 'writes shayari in secret', 'has a cousin in every locality', 'naps after lunch, no exceptions'];

/* What people post in the mohalla group. Each line belongs to a real problem in the simulation. */
D.MSG = {
  water: ['Three days, no water in the tap. Koi tanki lagwa do yaar.', 'Paani comes at 4:00 am and leaves at 4:10.', 'Bucket line started at 5 am. I was number 38.'],
  power: ['Light gayi. Phir se.', 'Even my inverter has given up now.', 'Studying by phone torch. Full 90s feeling.'],
  jam: ['Office is 2 km away. I left yesterday.', 'Jam so long the thela wala sold me two chais and a belt.', 'Moved one metre. Personal best.'],
  phatak: ['Phatak closed again. Three trains, zero patience.', 'Finished a whole podcast at the railway crossing.'],
  safai: ['Kooda pile has its own pin code now.', 'Garbage van is a myth my parents tell me.', 'Even the crows are complaining about this corner.'],
  health: ['Clinic is so far, I got better on the way.', 'Nearest doctor is a bus and a prayer away.'],
  school: ['Beta does homework in the e-rickshaw. School is that far.', 'Class has 90 kids and one fan.'],
  safety: ['My cycle got stolen. Again. The same cycle.', 'No patrol here after 8 pm. Please do something.'],
  fire: ['If something burns here, the engine will find ash.', 'Wiring here is one spark away from the news.'],
  air: ['White kurta went on the terrace, grey kurta came back.', 'Chimney smoke for breakfast, lunch and dinner.'],
  jobs: ['Degree hai, naukri nahi. Open a mill or a market, please.', 'Applied to 14 places. There are only 14 places.'],
  tax: ['Saw the tax bill and my chai went cold.', 'Tax toh metro city wala hai. Metro kahan hai?'],
  shops: ['Dukaan open, customers missing. We need homes nearby.', 'Sold one biscuit packet today. To myself.'],
  staff: ['Machines ready, workers nahi. Need homes closer to the mills.', 'Hiring board has been up for two months.'],
  flood: ['Ganga ji ghar aa gayi. Literally.', 'Ground floor is now a swimming pool. Send help and samosas.'],
  river: ['Went to the river. Came back holding my nose.', 'Dadi says there were dolphins here once. I want to see one.'],
  good: ['Evening walk in this mohalla, ekdum mast.', 'Honestly? City theek chal rahi hai.', 'Chai, breeze, no jam. What more do you need.'],
  clean: ['Dipped my feet in the Ganga after ten years. Clear paani!', 'Saw a dolphin near the ghat. I am not even joking.'],
  diwali: ['Whole street is glowing. Come see our gali.', 'Fourth box of sweets today. Worth it.'],
  holi: ['Nobody in this photo is wearing a colour they own.', 'Gulaal in my ears till next Tuesday.'],
  kites: ['Woh kaata! Cut six kites from this roof.', 'Neck hurts, fingers cut, heart full.'],
  fog: ['Fog so thick I said namaste to a scooter.', 'Train is only nine hours late. Miracle.'],
  rain: ['First rain! Pakora stall has a line till the chauraha.', 'Umbrella flew to the next locality.'],
  heat: ['Even my shadow went indoors.', '45 degrees. The road is making dosa.'],
  loan: ['Bank ka notice city office ke gate pe laga hai. Log selfie le rahe hain.', 'City ki EMI bounce ho gayi. Meri bhi. Full support.']
};

/* ---------- Goals, in order. v returns progress. ---------- */
D.GOALS = [
  { k: 'road', t: 'Draw 8 plots of street off the highway', why: 'Everything grows along a road.', tool: 'sadak', g: 8, v: s => s.done.road, r: 60000 },
  { k: 'homes', t: 'Zone 12 plots for homes along it', why: 'Families arrive by train and look for land.', tool: 'zR', g: 12, v: s => s.done.zR, r: 60000 },
  { k: 'water', t: 'Place a borewell on the street', why: 'No water, no families.', tool: 'bore', g: 1, v: s => s.count('bore') + s.count('tanki'), r: 50000 },
  { k: 'power', t: 'Place a grid substation', why: 'Supply follows the road, no wires to draw.', tool: 'sub', g: 1, v: s => s.count('sub') + s.count('solar'), r: 80000 },
  { k: 'shops', t: 'Zone 5 plots for a bazaar', why: 'People need a place to buy, and a place to work.', tool: 'zC', g: 5, v: s => s.done.zC, r: 50000 },
  { k: 'mills', t: 'Zone 6 plots for industry, away from homes', why: 'Mills hire many, but the smoke travels.', tool: 'zI', g: 6, v: s => s.done.zI, r: 50000 },
  { k: 'p100', t: 'Reach 100 people', why: 'A mohalla of your own.', g: 100, v: s => s.pop, r: 200000 },
  { k: 'follow', t: 'Tap a person or vehicle and follow them', why: 'Everyone here has a name, a home and a job.', g: 1, v: s => s.done.follow, r: 100000 },
  { k: 'p300', t: 'Reach 300 people', g: 300, v: s => s.pop, r: 200000, why: 'Clinics and schools open up soon.' },
  { k: 'health', t: 'Bring health care to 70% of people', why: 'Care travels by road, so place it centrally.', tool: 'clinic', g: 70, v: s => Math.round(s.cover.health * 100), u: '%', r: 150000 },
  { k: 'school', t: 'Bring schools to 70% of people', tool: 'school', g: 70, v: s => Math.round(s.cover.school * 100), u: '%', r: 150000, why: 'Children should not need an hour to reach class.' },
  { k: 'safai', t: 'Garbage rounds for 70% of people', tool: 'safai', g: 70, v: s => Math.round(s.cover.safai * 100), u: '%', r: 150000, why: 'A clean gali is worth more.' },
  { k: 'p800', t: 'Reach 800 people', g: 800, v: s => s.pop, r: 300000, why: 'From mohalla to kasba.' },
  { k: 'signal', t: 'Put a signal on a busy junction', tool: 'signal', g: 1, v: s => s.done.junc, r: 100000, why: 'Open the traffic view to find the worst one.' },
  { k: 'ghat', t: 'Build 6 plots of ghat', tool: 'ghat', g: 6, v: s => s.done.ghat, r: 250000, why: 'Come back at dusk to see the lamps.' },
  { k: 'river45', t: 'Bring the Ganga up to 50', tool: 'etp', g: 50, v: s => Math.round(s.river), r: 400000, why: 'Treat what the mills and drains pour in.', from: 1000 },
  { k: 'p2000', t: 'Reach 2,000 people', g: 2000, v: s => s.pop, r: 500000, why: 'From kasba to nagar.' },
  { k: 'rob', t: 'Replace a level crossing with an overbridge', tool: 'rob', g: 1, v: s => s.done.rob, r: 300000, why: 'No more waiting at the phatak.' },
  { k: 'mood', t: 'Lift the city mood to 70', g: 70, v: s => Math.round(s.mood), r: 500000, why: 'Tap unhappy homes to see exactly why.' },
  { k: 'p5000', t: 'Reach 5,000 people', g: 5000, v: s => s.pop, r: 1000000, why: 'From nagar to shehar.' },
  { k: 'metro', t: 'Connect 3 metro stations', tool: 'metro', g: 3, v: s => s.metroStn, r: 800000, why: 'One metro line replaces a very bad jam.' },
  { k: 'dolphin', t: 'Bring the river dolphins back', g: 75, v: s => Math.round(s.river), r: 2000000, why: 'They return when the Ganga stays above 75.' },
  { k: 'p10000', t: 'Reach 10,000 people', g: 10000, v: s => s.pop, r: 2000000, why: 'Mahanagar.' },
  { k: 'net', t: 'Earn \u20b95 L in a month', g: 500000, v: s => Math.max(0, Math.round(s.lastNet)), m: 1, r: 1000000, why: 'A city that pays for itself.' },
  { k: 'p25000', t: 'Reach 25,000 people', g: 25000, v: s => s.pop, r: 5000000, why: 'The biggest name on the board.' },
  { k: 'fly', t: 'Fly over a jam', g: 1, v: s => s.done.fly || 0, tool: 'fly', r: 1500000, why: 'Drag a flyover along your busiest road, across its junctions.' },
  { k: 'rule', t: 'Give a mohalla its own rule', g: 1, v: s => s.done.rule || 0, r: 500000, why: 'Menu, then Mohalla rules. Start with the one that has the most lorries.' },
  { k: 'dig', t: 'Dig a tunnel', g: 1, v: s => s.done.dig || 0, tool: 'tunnel', r: 2500000, why: 'Straight under the river, if you dare.' }
];
D.RANKS = [[0, 'Khaali zameen'], [50, 'Mohalla'], [800, 'Kasba'], [2000, 'Nagar'], [5000, 'Shehar'], [10000, 'Mahanagar'], [25000, 'Rajdhani']];

/* ---------- Who lends money to a city ----------
   at: people it takes before they open. min, max: the least they lend, and the most a city may owe them. rate: interest a year, in percent, with a BBB rating.
   yrs: how long you can take. ok: the weakest rating they accept, as a place in D.GRADES. save: 1 when the EMI must fit in what the city saves each month.
   bond: 1 when only interest goes out, and the whole sum on the last day. Loans remember their lender by k, so never rename one. */
D.BANKS = [
  { k: 'sahkari', n: 'Sahkari Bank', at: 50, min: 100000, max: 1000000, step: 50000, rate: 12, yrs: [1, 2, 3], ok: 6, d: 'Small and quick. Lends against tax income, even when the city loses money.' },
  { k: 'vikas', n: 'Nagar Vikas Bank', at: 800, min: 500000, max: 10000000, step: 100000, rate: 9.5, yrs: [3, 5, 7], ok: 4, save: 1, d: 'Bigger and cheaper. The EMI has to fit in what the city saves each month.' },
  { k: 'bond', n: 'City bond', at: 5000, min: 5000000, max: 50000000, step: 1000000, rate: 7.8, yrs: [5, 10], ok: 2, save: 1, bond: 1, d: 'Savers all over the country lend to you. Only interest goes out each month, then the whole sum on the last day.' }
];
D.FEE = .01;                   // the banks keep this part of every loan
/* Credit rating: letters, points it takes, the same in a word, and what it adds to the interest */
D.GRADES = [['AAA', 95, 'excellent', -1], ['AA', 85, 'very good', -.7], ['A', 72, 'good', -.4], ['BBB', 58, 'fair', 0], ['BB', 45, 'shaky', 1], ['B', 30, 'weak', 2.5], ['C', 0, 'very weak', 5], ['D', -1e9, 'nobody lends', 5]];

/* ---------- Festivals and seasons ---------- */
D.FEST = [
  { m: 0, k: 'kites', n: 'Makar Sankranti', d: 'Kites over every roof.', trade: 1.1 },
  { m: 2, k: 'holi', n: 'Holi and Ganga Mela', d: 'Colour in every gali.', trade: 1.15 },
  { m: 3, k: 'eid', n: 'Eid', d: 'Lanterns, sewai, new clothes.', trade: 1.25 },
  { m: 7, k: 'azadi', n: 'Independence Day', d: 'Lights and kites for August.', trade: 1.1 },
  { m: 9, k: 'diwali', n: 'Diwali', d: 'Every roof lit. Fireworks after dark.', trade: 1.5 },
  { m: 11, k: 'xmas', n: 'Christmas', d: 'Stars and string lights.', trade: 1.15 }
];

/* ---------- Events: a choice, and consequences that last ---------- */
const mood = (s, v, m, l) => s.mod('mood', v, m, l);
D.EVENTS = [
  { k: 'thela', at: 300, who: 'Street vendors', t: 'Carts on the footpath', x: 'Forty thela walas have taken over the busiest footpath. Shoppers love it. Drivers do not.',
    o: [{ t: 'Build a vending zone', c: 150000, r: 'Bazaar trade up 12% for 12 months', f: s => { s.mod('trade', .12, 12, 'Vending zone'); mood(s, 2, 12, 'Vending zone'); } },
        { t: 'Fine them', c: -60000, r: 'Quick cash, mood down for 4 months', f: s => mood(s, -5, 4, 'Vendors fined') },
        { t: 'Let them be', c: 0, r: 'Roads carry 15% less for 4 months', f: s => { s.mod('road', -.15, 4, 'Carts on the road'); mood(s, 1, 4, 'Street food everywhere'); } }] },
  { k: 'katiya', at: 500, who: 'Power office', t: 'Hooks on the power lines', x: 'A quarter of the load is katiya, illegal hooks thrown on the lines at night.',
    o: [{ t: 'Lay insulated cable', c: 300000, r: 'Power demand down 12% for good', f: s => s.mod('power', -.12, 999, 'Insulated cable') },
        { t: 'Run night raids', c: 40000, r: 'Demand down 8%, mood down, 5 months', f: s => { s.mod('power', -.08, 5, 'Raids'); mood(s, -4, 5, 'Night raids'); } },
        { t: 'Look away', c: 0, r: 'Demand up 10% for 6 months', f: s => s.mod('power', .1, 6, 'Katiya') }] },
  { k: 'dump', at: 700, who: 'Boatman on the river', t: 'Night tankers at the drain', x: 'Tankers from the tannery side are emptying into the river after midnight. He has photos.',
    o: [{ t: 'Subsidise treatment', c: 400000, r: 'Factory waste down 25% for good', f: s => s.mod('eff', -.25, 999, 'Treatment subsidy') },
        { t: 'Heavy fines', c: -150000, r: 'Industry output down 10%, 6 months', f: s => { s.mod('ind', -.1, 6, 'Fines'); s.mod('eff', -.15, 6, 'Fines'); } },
        { t: 'Delete the photos', c: 0, r: 'The Ganga loses 6 points now', f: s => { s.river = Math.max(2, s.river - 6); } }] },
  { k: 'cow', at: 250, who: 'Traffic constable', t: 'One cow, one chauraha', x: 'A very calm cow has been sitting in the middle of the junction since morning. She has a fan club now.',
    o: [{ t: 'Lead her away with rotis', c: 2000, r: 'Everyone claps', f: s => mood(s, 2, 2, 'The roti rescue') },
        { t: 'Start a shelter fund', c: 80000, r: 'Six fewer cows on the roads', f: s => s.mod('cows', -6, 999, 'Shelter fund') },
        { t: 'Make her mascot', c: 0, r: 'Mood up, junctions 8% slower, 3 months', f: s => { mood(s, 3, 3, 'City mascot'); s.mod('road', -.08, 3, 'Mascot in the junction'); } }] },
  { k: 'heat', at: 400, m: [3, 4, 5], who: 'Weather office', t: 'Loo warning: 46 degrees', x: 'A week of burning wind. Old people and labourers will suffer first.',
    o: [{ t: 'Water stalls and shade', c: 120000, r: 'Mood up for 3 months', f: s => mood(s, 3, 3, 'Water stalls') },
        { t: 'Close work at noon', c: 0, r: 'Industry down 12% for 2 months', f: s => s.mod('ind', -.12, 2, 'Noon closing') },
        { t: 'Do nothing', c: 0, r: 'Mood falls for 3 months', f: s => mood(s, -7, 3, 'Nobody came in the heat') }] },
  { k: 'nala', at: 600, m: [4, 5], who: 'Sanitation inspector', t: 'Drains before the rain', x: 'The nalas are packed with plastic. The monsoon is weeks away.',
    o: [{ t: 'Clean all of them', c: 200000, r: 'Flood level 30% lower this year', f: s => s.mod('flood', -.3, 6, 'Clean drains') },
        { t: 'Only the big ones', c: 80000, r: 'Flood level 12% lower', f: s => s.mod('flood', -.12, 6, 'Some drains') },
        { t: 'Next year', c: 0, r: 'Flood level 15% higher', f: s => s.mod('flood', .15, 6, 'Blocked drains') }] },
  { k: 'fog', at: 400, m: [11, 0], who: 'Night watchman', t: 'Cold wave', x: 'Four degrees and fog. People are sleeping outside the station.',
    o: [{ t: 'Open night shelters', c: 140000, r: 'Mood up for 4 months', f: s => mood(s, 4, 4, 'Night shelters') },
        { t: 'Bonfires at every chauraha', c: 30000, r: 'Mood up a little, air a little worse', f: s => { mood(s, 2, 2, 'Alaav'); s.mod('air', .1, 2, 'Bonfires'); } },
        { t: 'Not our job', c: 0, r: 'Mood falls for 3 months', f: s => mood(s, -5, 3, 'Left in the cold') }] },
  { k: 'film', at: 1200, who: 'Production manager', t: 'A film wants the ghat', x: 'A film crew wants the riverfront for a month. The hero will also need parking.',
    o: [{ t: 'Welcome them', c: -250000, r: 'Money now, roads 10% slower, 2 months', f: s => { s.mod('road', -.1, 2, 'Film shoot'); mood(s, 2, 2, 'Saw the hero'); } },
        { t: 'Only at night', c: -120000, r: 'Less money, no trouble', f: () => {} },
        { t: 'Refuse', c: 0, r: 'Quiet river, slightly sad fans', f: s => mood(s, -1, 2, 'No film') }] },
  { k: 'oldmill', at: 1500, who: 'Retired weaver', t: 'The mill whistle', x: 'He worked forty years at the closed mill. He asks if the whistle could sound again, once a day.',
    o: [{ t: 'Restore the whistle', c: 60000, r: 'Mood up for a year', f: s => { mood(s, 3, 12, 'The mill whistle'); s.whistle = 1; } },
        { t: 'Give him the whistle', c: 0, r: 'One very happy weaver', f: s => mood(s, 1, 6, 'A kind gesture') }] },
  { k: 'erick', at: 900, who: 'E-rickshaw union', t: 'Two thousand e-rickshaws', x: 'They fill every junction, and they also carry everyone.',
    o: [{ t: 'Fixed routes and stands', c: 180000, r: 'Roads carry 10% more for good', f: s => s.mod('road', .1, 999, 'E-rickshaw routes') },
        { t: 'Licence fee', c: -120000, r: 'Income now, mood down, 4 months', f: s => mood(s, -3, 4, 'Licence fee') },
        { t: 'Leave it', c: 0, r: 'Roads carry 10% less, 6 months', f: s => s.mod('road', -.1, 6, 'E-rickshaw rush') }] },
  { k: 'pothole', at: 500, m: [8, 9], who: 'Everyone', t: 'After the rain, the potholes', x: 'One pothole on the main road now has a name, a birthday and a fan page.',
    o: [{ t: 'Repair everything', c: 180000, r: 'Roads carry 8% more for 8 months', f: s => s.mod('road', .08, 8, 'Fresh roads') },
        { t: 'Patch the worst', c: 60000, r: 'Good enough', f: () => {} },
        { t: 'Send a birthday cake', c: 1000, r: 'Funny, and 12% slower for 5 months', f: s => { s.mod('road', -.12, 5, 'Potholes'); mood(s, 1, 1, 'The pothole birthday'); } }] },
  { k: 'library', at: 1000, who: 'Students', t: 'A place to study', x: 'They study under the station lights because there is nowhere quiet at home.',
    o: [{ t: 'Open reading rooms', c: 220000, r: 'Mood up for good', f: s => mood(s, 3, 999, 'Reading rooms') },
        { t: 'More lights at the station', c: 40000, r: 'Mood up for 6 months', f: s => mood(s, 2, 6, 'Study lights') }] },
  { k: 'lost', at: 350, who: 'Worried mother', t: 'Chintu is lost', x: 'Red shirt, seven years old, last seen near the bazaar chasing a kite. Find him on the streets and tap him.', o: [{ t: 'Start looking', c: 0, r: 'You have one day', f: s => s.startLost() }, { t: 'Send the police', c: 5000, r: 'They will find him by evening', f: s => mood(s, 1, 1, 'Chintu found') }] },
  { k: 'dengue', at: 900, m: [7, 8, 9], who: 'Medical officer', t: 'Dengue in the wards', x: 'Standing water and garbage. Hospital beds are filling up.',
    o: [{ t: 'Fogging and beds', c: 260000, r: 'Contained', f: s => mood(s, 1, 3, 'Fast response') },
        { t: 'Fogging only', c: 90000, r: 'Mood down for 2 months', f: s => mood(s, -3, 2, 'Dengue') },
        { t: 'Advise people to sleep more', c: 0, r: 'Mood falls hard for 4 months', f: s => mood(s, -9, 4, 'Dengue') }] },
  { k: 'mela', at: 1500, m: [2, 10], who: 'Mela committee', t: 'A mela on the riverbank', x: 'Giant wheel, jalebi, a magician who is not very good.',
    o: [{ t: 'Give it the full bank', c: 100000, r: 'Trade up 20%, roads 8% slower, 2 months', f: s => { s.mod('trade', .2, 2, 'Mela'); s.mod('road', -.08, 2, 'Mela crowd'); mood(s, 4, 3, 'The mela'); } },
        { t: 'Small one only', c: 20000, r: 'Trade up 8% for 2 months', f: s => { s.mod('trade', .08, 2, 'Small mela'); mood(s, 1, 2, 'Small mela'); } }] }
];
D.PROBS = {
  water: 'Water', power: 'Power', jam: 'Long commute', safai: 'Garbage', health: 'Health care', school: 'School', safety: 'Safety', fire: 'Fire cover', air: 'Dirty air', jobs: 'No work', tax: 'Taxes', flood: 'Flood', river: 'River smell'
};
})();
