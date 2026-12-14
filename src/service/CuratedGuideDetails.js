// Structured, destination-specific travel guide data & offline guide assistant responder.
// No end-user API keys required. Clearly distinguishes verified laws/emergency numbers
// from local customs and practical travel recommendations.

const CITY_GUIDE_PROFILES = {
  delhi: {
    intro:
      'India’s capital weaves Mughal citadels, New Delhi tree-lined boulevards, dense wholesale bazaars, and the expansive Delhi Metro rail network into one vibrant metropolis.',
    food: {
      famousDishes: [
        { name: 'Chole Bhature', note: 'Spiced chickpea curry served piping hot with puffy deep-fried bhature, pickled chilies, and green chutney.' },
        { name: 'Butter Chicken & Dal Makhani', note: 'Slow-simmered tandoori chicken in velvety tomato-fenugreek gravy paired with overnight-cooked black lentils — both popularized in post-1947 Old Delhi.' },
        { name: 'Mughlai Kebabs & Mutton Nihari', note: 'Slow-braised overnight stew (nihari), seekh kebabs, and roomali roti anchored in the heritage lanes opposite Jama Masjid.' },
        { name: 'Bedmi Poori & Aloo Sabzi', note: 'Classic crisp lentil-stuffed breakfast poori with spiced potato curry and tangy dry-mango pickle.' },
      ],
      regionalSpecialties: [
        'North Indian Tandoori & Mughlai breads (Khamiri roti, Sheermal, Stuffed Paratha)',
        'Winter specialty Daulat Ki Chaat (airy saffron-pistachio milk froth churned only on cool mornings)',
        'State canteen thalis along Connaught Place / India Gate belt (Andhra Bhavan, Maharashtra Sadan)',
      ],
      streetFood: [
        { name: 'Old Delhi Stuffed Parathas', note: 'Shallow-fried parathas stuffed with spiced potato, paneer, rabri, or cauliflower at Paranthe Wali Gali.' },
        { name: 'Dilli Chaat (Aloo Tikki, Golgappe, Dahi Bhalla)', note: 'Crisp fried potato patties topped with tamarind-mint chutneys, spiced yogurt, and pomegranate seeds.' },
        { name: 'Nagra Chole Kulche & Ram Ladoo', note: 'Tangy white-pea chole tucked in griddled soft kulchas alongside crispy moong-dal fritters with grated radish.' },
      ],
      sweetsAndSnacks: [
        { name: 'Hot Jalebi & Rabri', note: 'Thick, crisp saffron-soaked jalebis served in leaf bowls at Dariba Kalan.' },
        { name: 'Shahi Tukda & Stuffed Mango/Pista Kulfi', note: 'Saffron-milk bread pudding studded with pistachios and traditional earthen-pot kulfi.' },
        { name: 'Winter Rewri & Gajak', note: 'Crisp sesame and jaggery winter confections widely sold across Old Delhi around December–January.' },
      ],
      drinks: [
        'Masala Chai brewed with ginger & cardamom in clay kulhad cups',
        'Sweet or salted Punjabi Lassi topped with malai',
        'Banta (lemon-kala namak fizz in classic marble-stoppered Codd bottles)',
        'Badam Milk served warm during chilly December–January evenings',
      ],
      verifiedPlaces: [
        { place: 'Paranthe Wali Gali & Dariba Kalan (Old Famous Jalebi Wala)', area: 'Chandni Chowk, Old Delhi', tryFor: 'Stuffed parathas, piping hot jalebi, bedmi poori' },
        { place: 'Karim’s & Al Jawahar (Gali Kababian)', area: 'Opposite Jama Masjid Gate 1', tryFor: 'Mutton nihari, seekh kebabs, mutton burra, khamiri roti' },
        { place: 'Sita Ram Diwan Chand', area: 'Paharganj (Chuna Mandi)', tryFor: 'Classic Chole Bhature & pickle' },
        { place: 'Bengali Market & Connaught Place (Khan Chacha / Kuremal)', area: 'Central New Delhi', tryFor: 'Chaat, golgappe, kathi rolls, and stuffed kulfi (Chawri Bazar original)' },
        { place: 'Majnu Ka Tilla & INA Dilli Haat Food Stalls', area: 'North Campus / South-Central Delhi', tryFor: 'Tibetan thukpa & momos, plus regional Indian state cuisines' },
      ],
    },
    culture: {
      languages: [
        'Hindi (primary spoken language across markets, transit, and neighborhoods)',
        'English (widely spoken across Metro counters, hotels, signage, and major restaurants)',
        'Punjabi & Urdu (common in Old Delhi heritage quarters, West/North Delhi, and signage)',
      ],
      phrases: [
        { phrase: 'Namaste / Aadaab', pronunciation: 'Nah-mah-stay', meaning: 'Respectful greeting with palms pressed together; works everywhere' },
        { phrase: 'Kripya / Shukriya', pronunciation: 'Krip-yaa / Shuk-ree-yaa', meaning: 'Please / Thank you' },
        { phrase: 'Bhaiya, iska daam kya hai?', pronunciation: 'Bhai-ya is-kaa daam kyaa hai', meaning: 'How much does this cost? (helpful at street stalls & autos)' },
        { phrase: 'Metro station kahan hai?', pronunciation: 'Meh-tro stay-shun ka-haan hai', meaning: 'Where is the Metro station?' },
        { phrase: 'Teekha kam rakhna', pronunciation: 'Tee-khaa kam rakh-naa', meaning: 'Please make it less spicy' },
      ],
      traditionsAndCustoms: [
        'Old Delhi preserves centuries-old guild lanes (silver in Dariba Kalan, spices in Khari Baoli, weddings in Kinari Bazaar) operating on family rhythms.',
        'Remove shoes outside temples, mosques, and gurudwaras before stepping inside; free shoe counters (joota ghar) are standard at Gurudwara Bangla Sahib and Jama Masjid.',
        'At Gurudwaras (Bangla Sahib, Sis Ganj), everyone covers their head cleanly with a scarf or provided bandana and visits the community kitchen (langar) respectfully.',
        'Use your right hand for eating traditional food, handing cash, or accepting temple prasad.',
      ],
      greetingsAndManners: [
        'Greet shopkeepers and elders politely with "Namaste" or a gentle nod before bargaining.',
        'Ask permission before photographing people in prayer halls, spice markets, or residential lanes.',
      ],
      dressExpectations: [
        'Smart casual in Central/South Delhi cafes; carry a light shawl or scarf for entering Jama Masjid, Hazrat Nizamuddin Dargah, or temples.',
        'In Dec–Jan mornings/nights, Delhi temperatures frequently dip near 6–10°C: pack warm sweaters, windproof jackets, and socks (especially for bare-foot temple floors).',
      ],
      diningEtiquette: [
        'Eat street food where turnover is visibly high and food is cooked fresh in front of you; drink sealed bottled water rather than tap water.',
        'In sit-down restaurants, a 5–10% tip is appreciated if no service charge is added on the bill.',
      ],
      preArrivalTips: [
        'Download Delhi Metro Rail (DMRC) Momentum 2.0 or use UPI / National Common Mobility Card (NCMC) / Metro QR tickets to skip ticket queues.',
        'Keep N95 masks handy if visiting in Nov–Jan when winter haze/AQI can spike.',
      ],
    },
    markets: [
      {
        name: 'Chandni Chowk & Khari Baoli',
        location: 'Old Delhi (Chandni Chowk Metro, Yellow Line)',
        famousFor: 'Mughal-era wholesale bazaar and Asia’s largest spice hub (Khari Baoli)',
        whatToBuy: 'Whole spices, dry fruits, attar perfumes, chikankari fabrics, silver jewelry, wedding attire',
        bestLookFor: 'Dariba Kalan (silverware), Kinari Bazaar (trims/ribbons), Khari Baoli rooftop view',
        advice: 'Visit Mon–Sat between 11:00 and 17:00 (most wholesale shops stay closed on Sundays). Walk or use cycle rickshaws; watch valuables in tight alleys.',
      },
      {
        name: 'Dilli Haat INA',
        location: 'Sri Aurobindo Marg, opposite INA Metro (Yellow/Pink Lines)',
        famousFor: 'Open-air craft & regional food village run by Delhi Tourism',
        whatToBuy: 'State-verified handlooms, Madhubani paintings, pottery, Kashmiri shawls, wooden crafts',
        bestLookFor: 'Rotating state artisan stalls and authentic state-food kiosks (Assam, Rajasthan, Maharashtra)',
        advice: 'Nominal ticketed entry (around ₹30–₹100). Open daily 10:30–22:00; peaceful and safer for first-time visitors than crowded wholesale bazaars.',
      },
      {
        name: 'Sarojini Nagar Market',
        location: 'South-West Delhi (Sarojini Nagar Metro, Pink Line)',
        famousFor: 'Budget export-surplus apparel, winter jackets, boots, and trendy accessories',
        whatToBuy: 'Winter coats, knitwear, casual denim, scarves, tote bags, costume earrings',
        bestLookFor: 'Export-surplus racks and lane stalls; inspect seams/zippers carefully before buying',
        advice: 'Expect brisk bargaining (often start ~40–50% below initial quote at street stalls). Avoid peak Saturday evening crowds if you dislike tight lanes; Mondays stay slightly quieter though some export stalls refresh stock Tue/Wed.',
      },
      {
        name: 'Janpath & Tibetan Market',
        location: 'Off Connaught Place (Janpath Metro, Violet Line)',
        famousFor: 'Accessible central street shopping for handicrafts, silver jewelry, and cotton wear',
        whatToBuy: 'Oxidized jewelry, leather juttis, brass decor, Gujarati embroidery bags, pashmina blends',
        bestLookFor: 'Fixed-price Central Cottage Industries Emporium nearby for guaranteed authentic Indian crafts',
        advice: 'Great pairing with Connaught Place cafés. Bargain politely in the open-air stalls; verify wool vs synthetic blends before paying premium prices.',
      },
      {
        name: 'Mahila Haat (Daryaganj Sunday Book Market)',
        location: 'Asaf Ali Road near Delhi Gate Metro (Sundays only)',
        famousFor: 'Legendary Sunday second-hand book bazaar moved from Daryaganj footpath to Mahila Haat ground',
        whatToBuy: 'Rare paperbacks, Hindi/English literature, textbooks, vintage magazines, art prints',
        bestLookFor: 'Early Sunday arrival (10:00–13:00) for clean hardcovers and collector titles',
        advice: 'Operates ONLY on Sundays (typically 09:00–19:00). Bring a sturdy cloth tote and cash/UPI small denominations.',
      },
    ],
    safety: {
      officialLaws: [
        'Delhi Metro Rules: Carry no sharp tools, flammable items, or unsealed liquor; photography/video inside moving Metro coaches and security zones is restricted (Delhi Metro O&M Act).',
        'Monument Rules (ASI): Tripods, drones (DGCA No-Drone zones across Lutyens’ Delhi & Kartavya Path), and outside food are prohibited inside Red Fort, Humayun’s Tomb, and Qutub Minar.',
        'Traffic & Public Rules: Front & rear seatbelts in cars, ISI helmets for two-wheeler riders & pillions, and public no-smoking laws are enforced with digital challans.',
      ],
      siteRules: [
        'No photography inside sanctums of Akshardham Temple (electronic devices including phones must be deposited at free cloakroom counters).',
        'Respect silent hours and dress rules at Jama Masjid, Bangla Sahib Gurudwara, and Lotus Temple.',
      ],
      safetyPrecautions: [
        'Emergency Contacts: Unified Emergency **112**, Police **100**, Ambulance **108 / 102**, Tourist Helpline **1363**, Women Helpline **1091**, Delhi Metro Helpline **155370**.',
        'Winter Air & Fog (Dec–Jan): Dense morning fog can delay early trains/flights; check live departure status and carry an N95 mask on high-AQI mornings.',
        'Use verified Metro stations, Uber/Ola/BluSmart, or official Delhi Police Prepaid Taxi/Auto booths at New Delhi Railway Station (Ajmeri Gate/Paharganj side) & IGI Airport.',
      ],
      carryItems: [
        'Government photo ID (Aadhaar/Passport) required at Red Fort, Rashtrapati Bhavan, and train/hotel check-in',
        'Layered warm jacket/scarf for Dec–Jan mornings/nights + comfortable closed walking shoes',
        'UPI-enabled phone or small ₹50/₹100 cash notes for rickshaws, cloakrooms, and street stalls',
      ],
      avoid: [
        'Avoid touts at New Delhi Railway Station or Connaught Place claiming a "government tourist office" moved or a hotel/station is closed — navigate only to official counters.',
        'Avoid unlit isolated stretches late at night; stick to well-lit Metro corridors, Connaught Place, Aerocity, Hauz Khas, or Khan Market.',
        'Avoid unsealed street-side cut fruit or unfiltered ice if you have a sensitive stomach.',
      ],
    },
  },
  bhopal: {
    intro:
      'Known as the City of Lakes, Bhopal pairs Upper Lake (Bhojtal) waterfront promenades and Mughal-era Chowk architecture with serene Bharat Bhawan arts spaces and tribal heritage museums.',
    food: {
      famousDishes: [
        { name: 'Bhopali Gosht Korma', note: 'Slow-cooked mutton curry enriched with browned onions, kewra water, whole spices, and saffron — signature Nawabi dish.' },
        { name: 'Seekh Kebabs & Nalli Nihari', note: 'Charcoal-grilled minced meat skewers & spiced marrow stew served with soft sheermal across Old Bhopal.' },
        { name: 'Bhopali Rizala', note: 'Fragrant white cashew-yogurt gravy with tender chicken and mild green chilies.' },
      ],
      regionalSpecialties: [
        'Malwa-Bhopali Poha-Jalebi breakfast served everywhere from New Market to Chowk Bazaar',
        'Bhopali Paan (betel leaf folded with rose gulkand, fennel, and cardamom)',
      ],
      streetFood: [
        { name: 'Bhopali Poha & Crispy Jalebi', note: 'Steamed flattened rice topped with ratlami sev, fennel, chopped onions, and fresh lemon paired with hot jalebi.' },
        { name: 'Chatori Gali Kebabs & Boti Roll', note: 'Night-time food lane in Ibrahimpura famous for grilled kebabs, tandoori platters, and mutton samosas.' },
      ],
      sweetsAndSnacks: [
        { name: 'Mawa Bati', note: 'Deep-fried khoya dumplings stuffed with pistachio-cardamom and soaked in warm sugar syrup (richer cousin of gulab jamun).' },
        { name: 'Bhopali Shahi Tukda', note: 'Crisp ghee-toasted bread soaked in thick saffron rabri and nuts.' },
      ],
      drinks: [
        'Bhopali Sulaimani Chai (distinctive pink-tinted salted & spiced milk tea unique to Bhopal)',
        'Kulhad Masala Chai & fresh Sugarcane juice near Boat Club promenade',
      ],
      verifiedPlaces: [
        { place: 'Chatori Gali (Ibrahimpura / Chowk Bazaar)', area: 'Old Bhopal', tryFor: 'Evening seekh kebabs, nihari, Mawa Bati, Shahi Tukda' },
        { place: 'Manohar Dairy & Restaurant / New Market', area: 'MP Nagar & TT Nagar', tryFor: 'Morning Poha-Jalebi, chaat, pure vegetarian sweets & thali' },
        { place: 'Raju Tea Stall / Peer Gate Chowk', area: 'Peer Gate, Old Bhopal', tryFor: 'Authentic Bhopali salted Sulaimani Chai' },
      ],
    },
    culture: {
      languages: [
        'Hindi (primary local language with warm Urdu-influenced Bhopali cadence)',
        'English (understood at hotels, museums like IGRMS / Bharat Bhawan, and malls)',
      ],
      phrases: [
        { phrase: 'Namaste / Aadaab', pronunciation: 'Nah-mah-stay / Aa-daab', meaning: 'Respectful greeting across Old and New Bhopal' },
        { phrase: 'Miyan / Bhaiya, yeh kahan milega?', pronunciation: 'Mi-yaan, yeh ka-haan mi-lay-gaa', meaning: 'Friendly Bhopali way to ask where something is' },
        { phrase: 'Ek Sulaimani chai dena', pronunciation: 'Ek Su-lai-maa-nee chai day-naa', meaning: 'Please serve one Bhopali Sulaimani tea' },
      ],
      traditionsAndCustoms: [
        'Bhopal’s Old City reflects Begum-era courtly etiquette ("Bhopali tehzeeb") — unhurried conversation and hospitality over tea.',
        'Remove footwear cleanly at Taj-ul-Masajid courtyard entrance and Bhojpur Shiva Temple sanctuaries.',
      ],
      greetingsAndManners: ['Ask politely before photographing worship areas inside Taj-ul-Masajid or tribal museum exhibits.'],
      dressExpectations: ['Modest clothing covering shoulders/knees for Taj-ul-Masajid (scarves available at entry) and winter layers near Upper Lake evenings (Dec–Jan).'],
      diningEtiquette: ['Savor Old City food streets after 19:00; try pairing spicy kebabs with sweet Mawa Bati as locals do.'],
      preArrivalTips: ['Upper Lake (Bhojtal) is split cleanly from Van Vihar National Park; start Boat Club / Van Vihar mornings early around 07:30–09:00 before noon sun.'],
    },
    markets: [
      {
        name: 'Chowk Bazaar & Sarafa',
        location: 'Old Bhopal (near Peer Gate / Moti Masjid)',
        famousFor: 'Heritage Begum-era bazaar known for zardozi beadwork, batuas (embroidered pouches), and silverware',
        whatToBuy: 'Bhopali zardozi purses (batuas), silver jewelry, Chanderi & Maheshwari sarees, attar',
        bestLookFor: 'Handmade velvet batuas and genuine Maheshwari silk weaves from MP weavers',
        advice: 'Best explored on foot in the afternoon/early evening; autos drop cleanly at Peer Gate before narrow lanes.',
      },
      {
        name: 'Mrignayani Emporium (MP State Govt Craft Store)',
        location: 'GTB Complex, TT Nagar (New Market)',
        famousFor: 'Fixed-price authentic Madhya Pradesh handlooms & Gond tribal art',
        whatToBuy: 'Chanderi/Maheshwari textiles, Bagh block prints, Gond paintings, Dhokra brass figurines',
        bestLookFor: 'Government craft certification tags on Chanderi and Bagh textiles',
        advice: 'Zero bargaining stress; ideal if you want certified authentic MP crafts.',
      },
      {
        name: 'New Market (TT Nagar)',
        location: 'Central New Bhopal',
        famousFor: 'Everyday shopping promenade with footwear, bookshops, eateries, and winter wear',
        whatToBuy: 'Casual clothing, sweets, travel essentials, leather goods',
        bestLookFor: 'Top N Town ice cream parlour & Manohar Dairy nearby',
        advice: 'Closed Mondays for parts of weekly market; vibrant in evenings.',
      },
    ],
    safety: {
      officialLaws: [
        'Van Vihar National Park Rules: Plastic bags, littering, feeding wildlife, and stepping off designated walking/cycling tracks are strictly prohibited under Wildlife Protection rules.',
        'No littering or bathing near Bhojtal Boat Club promenades; helmet laws are strictly checked across MP Nagar & Link Roads.',
      ],
      siteRules: [
        'Taj-ul-Masajid welcomes visitors outside Friday congregation prayer hours with respectful quiet & head covering.',
      ],
      safetyPrecautions: [
        'Emergency Contacts: **112** National Emergency, **100** Police, **108** Ambulance, **1363** Tourist Helpline.',
        'Book app cabs (Ola/Uber) or agree auto-rickshaw fares upfront before riding between Old Bhopal and Rani Kamalapati/MP Nagar.',
      ],
      carryItems: ['Light jacket for lakeside evening breezes', 'Walking shoes for IGRMS open-air tribal museum', 'Cash/UPI for Old Bhopal stalls'],
      avoid: ['Avoid entering Old City lanes with a wide private car at peak evening hours; park outside Peer Gate and walk.', 'Avoid photography restrictions near active security checkpoints at Secretariat (Vallabh Bhawan).'],
    },
  },
  indore: {
    intro:
      'Indore blends Maratha-Holkar Rajwada palaces with India’s cleanest city streets and two legendary food districts — morning Chhappan Dukan and midnight Sarafa Bazaar.',
    food: {
      famousDishes: [
        { name: 'Indori Poha-Jalebi & Usal', note: 'Steamed saffron-yellow flattened rice crowned with Ratlami sev, crunchy jeeravan masala, fennel, pomegranate, and steaming sweet jalebi.' },
        { name: 'Dal Bafla', note: 'Slow-boiled-then-baked wheat baflas drenched in ghee and paired with spicy toor dal and ladoo.' },
        { name: 'Bhutte Ka Kees', note: 'Grated tender sweet-corn simmered gently with milk, mustard seeds, asafoetida, and coconut.' },
      ],
      regionalSpecialties: ['Malwa Garadu (crispy fried spiced yam cubes dusted in tangy jeeravan, peak winter treat)', 'Khopra Patties (potato-coconut spiced cutlets)'],
      streetFood: [
        { name: 'Sarafa Night Food Bazaar Eats', note: 'Joshi Dahi Bada, Vijay Chaat House Khopra Patties, Mawa Jalebi, and Bhutte Ka Kees starting after 20:00.' },
        { name: 'Chhappan Dukan (56 Shops)', note: 'Johnny Hot Dog (mutton/veg), Shikanji at Madhuram, egg benjos, and crisp Indori namkeen.' },
      ],
      sweetsAndSnacks: [
        { name: 'Mawa Jalebi & Kalakand', note: 'Dark caramel-hued soft jalebis made from reduced milk solids instead of plain flour.' },
        { name: 'Ratlami & Ujjaini Sev Namkeen', note: 'Clove-and-black-pepper spiced gram flour snacks packed fresh to carry home.' },
      ],
      drinks: ['Indori Shikanji (creamy spiced yogurt-milk-saffron-dry-fruit drink, completely different from North Indian lemon shikanji!)', 'Kulhad Masala Milk at Sarafa'],
      verifiedPlaces: [
        { place: 'Sarafa Bazaar Night Food Market', area: 'Behind Rajwada Palace', tryFor: 'Joshi Dahi Bada, Garadu, Bhutte Ka Kees, Shikanji (20:00–01:30)' },
        { place: 'Chhappan Dukan (56 Shops)', area: 'New Palasia', tryFor: 'Morning Poha-Jalebi, Khopra Patties, Johnny Hot Dog' },
      ],
    },
    culture: {
      languages: ['Hindi & Malwi (warm local dialect)', 'English in cafes and business districts'],
      phrases: [{ phrase: 'Namaste / Kaise ho bhaiya?', pronunciation: 'Kai-say ho bhai-yaa', meaning: 'Friendly greeting' }, { phrase: 'Jeeravan thoda zyada dalna', pronunciation: 'Jee-raa-van zyaa-daa daal-naa', meaning: 'Add extra Indori spice mix on poha/chaat' }],
      traditionsAndCustoms: ['Indore has consistently ranked #1 in India’s Swachh Survekshan civic cleanliness survey — citizens treat zero littering as city pride.', 'Sarafa transforms seamlessly from a daytime gold-jewelry bazaar into a spotless night food street at 20:00 sharp.'],
      greetingsAndManners: ['Warm food hospitality: locals eagerly recommend favorite stalls by shopkeeper name.'],
      dressExpectations: ['Modest casual wear for Khajrana Ganesh Temple & Kanch Mandir glass temple.'],
      diningEtiquette: ['Wash/sanitize hands and drop every plate/cup strictly into segregated color-coded Swachh dustbins inside Chhappan & Sarafa.'],
      preArrivalTips: ['Visit Sarafa only after 20:30 once jewelry shutters roll down.'],
    },
    markets: [
      { name: 'Sarafa Bazaar', location: 'Adjacent to Rajwada Palace', famousFor: 'Fine gold/silver jewelry by day (11:00–19:30) and iconic street food by night', whatToBuy: 'Silver trinkets, Indori namkeen nearby, midnight street food', bestLookFor: 'Historic wooden facades & silver craftsmanship', advice: 'Walk from Rajwada; auto/cab parking is restricted near evening crowd barriers.' },
      { name: 'Sitlamata Bazaar', location: 'Old Indore near Rajwada', famousFor: 'Maheshwari & Chanderi sarees, bandhani fabrics, wedding lehengas', whatToBuy: 'Handloom sarees & Rajasthani/MP fabrics', bestLookFor: 'Pure silk-cotton Maheshwari borders', advice: 'Weekday mornings (11:30–16:00) avoid tight evening traffic.' },
    ],
    safety: {
      officialLaws: ['Strict civic anti-littering bylaws in Indore Municipal zones: always use segregated dry/wet bins or risk spot civic fines.', 'Helmet compliance enforced on AB Road & Ring Road.'],
      siteRules: ['No footwear inside Kanch Mandir (Jain Glass Temple) and leather belts/items restricted inside certain inner sanctums.'],
      safetyPrecautions: ['Emergency Contacts: **112** / **100** Police, **108** Ambulance, **1363** Tourist Helpline.'],
      carryItems: ['Reusable water bottle & wet wipes for street food hops', 'Comfortable walking shoes'],
      avoid: ['Avoid driving a 4-wheeler into Sarafa / Rajwada old lanes in the evening — take an e-rickshaw or walk the final 300 m.'],
    },
  },
  jaipur: {
    intro:
      'Rajasthan’s Pink City rises cleanly between terracotta palace facades inside the Walled City, hilltop Amber-Nahargarh fortresses, and block-print textile workshops.',
    food: {
      famousDishes: [
        { name: 'Dal Baati Churma', note: 'Baked wheat dough balls dipped in pure ghee with five-lentil panchmel dal and sweet crushed wheat-jaggery churma.' },
        { name: 'Laal Maas (Fiery Mutton Curry)', note: 'Royal Rajasthani meat curry slow-cooked with red Mathania chilies and garlic.' },
        { name: 'Gatte Ki Sabzi & Ker Sangri', note: 'Steamed gram-flour dumplings in spiced yogurt gravy paired with desert berries & beans.' },
      ],
      regionalSpecialties: ['Thali feasts at traditional Chokhi Dhani or heritage courtyard kitchens', 'Bajre Ki Roti with garlic chutney in winter'],
      streetFood: [
        { name: 'Pyaaz Kachori & Mirchi Bada', note: 'Flaky deep-fried pastries stuffed with spiced caramelized onion at Rawat Mishtan Bhandar.' },
        { name: 'Masala Chowk Street Food', note: 'Hygienic open-air courtyard in Ram Niwas Garden bringing iconic Jaipur stalls under one ticketed hub.' },
      ],
      sweetsAndSnacks: [
        { name: 'Ghevar (Malai & Plain)', note: 'Honeycomb disc pastry soaked in sugar syrup and topped with thickened cream — iconic Jaipur sweet.' },
        { name: 'Mawa Kachori & Feeni', note: 'Sweetened khoya-filled kachori & winter delicate saffron vermicelli.' },
      ],
      drinks: ['Thick Sweet Lassi poured into terracotta kulhads at Lassiwala on MI Road', 'Spiced buttermilk (Chaach)'],
      verifiedPlaces: [
        { place: 'Lassiwala (Shop 312, Kishanlal Govind Narain Agarwal)', area: 'MI Road', tryFor: 'Authentic morning kulhad lassi (beware neighboring lookalikes)' },
        { place: 'Rawat Mishtan Bhandar & LMB (Laxmi Misthan Bhandar)', area: 'Station Road / Johari Bazaar', tryFor: 'Pyaaz Kachori, Ghevar, Rajasthani Thali' },
        { place: 'Masala Chowk', area: 'Ram Niwas Garden (near Albert Hall)', tryFor: 'Samrat Samosa, Gulab Ji Chai, Ramchandra Kulfi in one spot' },
      ],
    },
    culture: {
      languages: ['Hindi & Rajasthani (Marwari / Dhundhari)', 'English across heritage forts & hotels'],
      phrases: [{ phrase: 'Khamma Ghani / Padharo Mhare Desh', pronunciation: 'Kham-maa Gha-nee', meaning: 'Traditional respectful Rajasthani greeting ("Welcome!")' }],
      traditionsAndCustoms: ['Warm desert hospitality ("Atithi Devo Bhava"); modest dress & shoe removal at Govind Dev Ji Temple and Birla Mandir.'],
      greetingsAndManners: ['Confirm metered auto fares or book Uber/Ola rather than unmetered touts outside Hawa Mahal.'],
      dressExpectations: ['Breathable cotton by day, warm fleece/shawl for breezy hilltop forts like Nahargarh after sunset in Dec–Jan.'],
      diningEtiquette: ['Eat dal baati by crushing baati gently and spooning hot dal + churma together.'],
      preArrivalTips: ['Buy a composite Rajasthan Archaeology ticket at Amber/Albert Hall if visiting multiple state monuments within 2 days.'],
    },
    markets: [
      { name: 'Johari Bazaar', location: 'Old Walled City (near Hawa Mahal)', famousFor: 'Kundan-Meenakari jewelry, precious stones & tie-dye sarees', whatToBuy: 'Gemstones (from certified shops only), Leheriya & Bandhani dupattas', bestLookFor: 'Meenakari enamel backs on traditional pendants', advice: 'Buy fine gemstones/gold ONLY from established certified jewelers with receipts, never from street touts promising export margins.' },
      { name: 'Bapu Bazaar & Nehru Bazaar', location: 'Link Road between Sanganeri Gate & Ajmeri Gate', famousFor: 'Camel-leather mojris (juttis), block-print cottons & lac bangles', whatToBuy: 'Sanganeri/Bagru block-print bedsheets, juttis, lac bangles', bestLookFor: 'Natural indigo/vegetable dye stamps', advice: 'Expect polite bargaining (~20–30%).' },
    ],
    safety: {
      officialLaws: ['ASI/State monument photography: commercial shoots & drones require prior state permission; no defacing sandstone walls.', 'Rajasthan Wildlife rules protect peacocks/monkeys at Amber & Galta Ji (do not tease or feed wild monkeys).'],
      siteRules: ['Respect temple prayer queues & cloakroom guidelines at Govind Dev Ji Temple.'],
      safetyPrecautions: ['Emergency Contacts: **112** / **100** Police, **108** Ambulance, **1363** Tourist Helpline.', 'Decline unsolicited "free tuk-tuk gem factory" commissions — drivers often take high markup detours.'],
      carryItems: ['Sunscreen, hat, walking sneakers for Amber ramparts & steep stepwells'],
      avoid: ['Avoid unverified "gemstone export" offers claiming you can resell in Europe/US at profit — a well-known tourist scam.'],
    },
  },
  mumbai: {
    intro: 'India’s coastal financial capital thrives along Victorian Gothic precincts, Art Deco Marine Drive bays, colonial Irani cafes, and fast-moving suburban rail corridors.',
    food: {
      famousDishes: [
        { name: 'Vada Pav & Misal Pav', note: 'Spiced mashed-potato fritter tucked inside soft ladi pav with dry garlic-peanut chutney.' },
        { name: 'Bombay Sandwich & Pav Bhaji', note: 'Buttered spiced vegetable mash topped with raw onion & lemon at Chowpatty / Juhu.' },
      ],
      regionalSpecialties: ['Malvani seafood & Surmai thalis', 'Parsi/Irani cafe Bun Maska & Berry Pulao at Britannia & Co.'],
      streetFood: [{ name: 'Bhel Puri, Sev Puri & Pani Puri', note: 'Mumbai tangy-sweet puffed-rice chaat along Girgaon Chowpatty.' }],
      sweetsAndSnacks: [{ name: 'Modak & Kulfi Falooda', note: 'Steamed sweet coconut-jaggery dumplings & rose-vermicelli falooda near Crawford Market.' }],
      drinks: ['Cutting Chai (half-glass strong spiced tea)', 'Irani Chai & Solkadhi (cooling kokum-coconut drink)'],
      verifiedPlaces: [
        { place: 'Britannia & Co. / Kyani & Co.', area: 'Ballard Estate / Marine Lines', tryFor: 'Parsi Berry Pulao & Irani Bun Maska' },
        { place: 'Ashok Vada Pav (Kirti College)', area: 'Dadar West', tryFor: 'Hot crispy vada pav with fried chilies' },
      ],
    },
    culture: {
      languages: ['Marathi, Hindi & English (universally understood across businesses and transit)'],
      phrases: [{ phrase: 'Chala / Kasa aahat?', pronunciation: 'Ka-saa aa-haat', meaning: 'Let’s go / How are you? in Marathi' }],
      traditionsAndCustoms: ['Black-and-yellow Kaali-Peeli taxis and BEST autos run strictly by digital meter — rare honesty across metros!'],
      greetingsAndManners: ['Queue briskly at suburban stations; avoid blocking doorway Boarding/Alighting sides during rush hours.'],
      dressExpectations: ['Coastal humid wear; modest attire at Haji Ali Dargah & Siddhivinayak Temple.'],
      diningEtiquette: ['Enjoy late-night dining comfortably around Bandra, Colaba & Marine Drive.'],
      preArrivalTips: ['During 08:30–11:00 and 17:30–20:30, take Metro Line 1/3 or local trains north–south instead of sitting in Western Express Highway traffic.'],
    },
    markets: [
      { name: 'Colaba Causeway', location: 'South Mumbai (Colaba)', famousFor: 'Artisan street jewelry, leather Kolhapuris, boutiques beside Leopold Cafe', whatToBuy: 'Kolhapuri chappals, brass curios, vintage posters', bestLookFor: 'Hand-stitched genuine leather chappals', advice: 'Bargain politely on footpath stalls; combine with Gateway of India morning visit.' },
      { name: 'Crawford Market (Mahatma Jyotiba Phule Mandai)', location: 'Fort / CSMT', famousFor: 'Historic 1869 Gothic market for spices, dry fruits, imports & flowers', whatToBuy: 'Alphonso mangoes (in season), cashews, saffron, dry fruits', bestLookFor: 'Heritage Lockwood Kipling stone frieze inside main hall', advice: 'Open Mon–Sat daytime; watch bags in dense aisles.' },
    ],
    safety: {
      officialLaws: ['Strict prohibition of sitting/leaning out of moving local train doors or crossing railway tracks.', 'Swachh coastal regulations prohibit littering along Marine Drive & Juhu Beach.'],
      siteRules: ['Tide warnings apply strictly on Haji Ali causeway and Worli seafront during high tide / monsoon swells.'],
      safetyPrecautions: ['Emergency Contacts: **112** / **100** Police, **108** Ambulance. Insist on the meter in Kaali-Peeli taxis.'],
      carryItems: ['Light rain/sweat layers', 'Comfortable sandals or sneakers'],
      avoid: ['Avoid un-ticketed fast local trains during peak 09:00–10:30 office rush if carrying large suitcases.'],
    },
  },
};

function findProfile(label = '') {
  const lower = String(label || '').toLowerCase();
  if (/\b(delhi|new delhi)\b/.test(lower)) return { key: 'delhi', profile: CITY_GUIDE_PROFILES.delhi };
  if (/\bbhopal\b/.test(lower)) return { key: 'bhopal', profile: CITY_GUIDE_PROFILES.bhopal };
  if (/\bindore\b/.test(lower)) return { key: 'indore', profile: CITY_GUIDE_PROFILES.indore };
  if (/\bjaipur\b/.test(lower)) return { key: 'jaipur', profile: CITY_GUIDE_PROFILES.jaipur };
  if (/\bmumbai\b/.test(lower)) return { key: 'mumbai', profile: CITY_GUIDE_PROFILES.mumbai };
  return null;
}

export function buildDestinationGuideContent({ destinationLabel, city, countryFacts, itinerary = [] }) {
  const matched = findProfile(destinationLabel || city);
  if (matched) return { isCuratedCity: true, city, ...matched.profile };

  const placeNames = itinerary
    .flatMap((d) => (d.plan || []).map((p) => p.place))
    .filter(Boolean);
  const marketStops = itinerary
    .flatMap((d) => (d.plan || []))
    .filter((p) => /market|bazaar|mall|haat|souk|shopping/i.test(`${p?.category || ''} ${p?.place || ''}`));
  const foodStops = itinerary
    .flatMap((d) => (d.plan || []))
    .filter((p) => /food|restaurant|cafe|dining|kitchen|bakery/i.test(`${p?.category || ''} ${p?.place || ''}`));

  return {
    isCuratedCity: false,
    city,
    intro: `${city} combines walkable historic quarters, neighborhood markets, regional kitchens, and mapped day-by-day attractions across your itinerary.`,
    food: {
      famousDishes: foodStops.length
        ? foodStops.slice(0, 4).map((s) => ({ name: s.place, note: `${s.category || 'Local dining'} stop near your ${s.time || 'day'} route.` }))
        : [{ name: `Regional dishes in ${city}`, note: 'Check Explore → Food & Restaurants above for verified neighborhood kitchens and bakeries.' }],
      regionalSpecialties: [`Look for lunch/dinner specials featuring seasonal produce local to ${city}.`],
      streetFood: [{ name: `Busy evening food quarters in ${city}`, note: 'Choose stalls with rapid turnover and freshly cooked hot dishes.' }],
      sweetsAndSnacks: [{ name: 'Local bakeries & sweet shops', note: 'Ask hotels/hosts for morning breakfast specialties.' }],
      drinks: ['Freshly brewed local tea or coffee; confirm sealed bottled water where tap potability isn’t explicitly posted.'],
      verifiedPlaces: foodStops.slice(0, 3).map((s) => ({ place: s.place, area: city, tryFor: s.category || 'Local dining' })),
    },
    culture: {
      languages: [countryFacts?.language || `Local language & English signage in ${city} transit hubs`],
      phrases: [
        { phrase: 'Hello / Good morning', pronunciation: 'Local polite greeting', meaning: 'Starts interactions warmly before asking directions' },
        { phrase: 'Please / Thank you', pronunciation: 'Polite courtesy', meaning: 'Essential in shops, restaurants, and ticket counters' },
      ],
      traditionsAndCustoms: [
        'Observe silent zones and posted footwear rules when entering religious shrines, temples, mosques, or memorials.',
        'Ask permission before photographing worshippers, street artisans, or private interiors.',
      ],
      greetingsAndManners: ['Use polite greetings when boarding transit or opening negotiations at open-air markets.'],
      dressExpectations: ['Keep light modest shoulder/knee coverage handy when active religious sites appear in your day plan.'],
      diningEtiquette: ['Check whether service charge is already included before tipping; keep smaller notes for independent stalls.'],
      preArrivalTips: [`Save offline map tiles and keep your ${placeNames.slice(0, 3).join(', ') || city} itinerary PDF handy before heading out.`],
    },
    markets: marketStops.length
      ? marketStops.slice(0, 4).map((m) => ({
          name: m.place,
          location: city,
          famousFor: m.category || 'Local shopping stop',
          whatToBuy: 'Regional crafts, apparel & everyday souvenirs',
          bestLookFor: 'Fixed-price craft cooperatives alongside open stalls',
          advice: 'Verify opening days/hours in Explore → Shopping before travelling across town.',
        }))
      : [
          {
            name: `${city} Central Market & Craft Streets`,
            location: `Central ${city}`,
            famousFor: 'Neighborhood shops, textiles, and daily produce',
            whatToBuy: 'Handicrafts, local packaged foods, and travel essentials',
            bestLookFor: 'Established artisan cooperatives and neighborhood bookshops',
            advice: 'Check Explore → Shopping above for exact mapped market coordinates around each itinerary stop.',
          },
        ],
    safety: {
      officialLaws: [
        'Follow posted municipal transit, luggage, drone, and museum-photography regulations at public stations and monuments.',
        'Carry government photo ID / passport copies required for rail boarding and hotel registration.',
      ],
      siteRules: ['Obey no-flash signs in heritage museums and remove shoes where posted outside temples/mosques.'],
      safetyPrecautions: [
        countryFacts
          ? `Verified emergency contacts: Police ${countryFacts.police}, Ambulance ${countryFacts.ambulance}, Fire ${countryFacts.fire}${countryFacts.touristHelpline ? `, Tourist Helpline ${countryFacts.touristHelpline}` : ''}.`
          : `Confirm local Police, Ambulance, and Hotel Desk emergency numbers on arrival in ${city}.`,
        'Use licensed meters, official transit apps, or pre-quoted rideshare fares when travelling across districts.',
      ],
      carryItems: ['Digital & printed TripSphere offline PDF', 'Comfortable walking shoes & weather layers'],
      avoid: ['Avoid unverified street touts near stations or exchanging currency outside authorized counters.'],
    },
  };
}

const MAJOR_EVENT_RE =
  /\b(lohri|makar sankranti|pongal|world book fair|republic day|bharat parv|beating retreat|holi|diwali|dussehra|eid|christmas|onam|navratri|janmashtami|ganesh|bihu|baishakhi|vaisakhi|heritage|festival|parade|carnival)\b/i;
const B2B_EXPO_RE =
  /\b(expo|trade fair|summit|conference|conclave|b2b|machinery|packaging|steel|pharma|auto parts|exhibition|plastics|chemical|led|paperex|buildcon)\b/i;

export function prioritizeGuideEvents(events = []) {
  return [...(Array.isArray(events) ? events : [])].sort((a, b) => {
    const score = (ev) => {
      const text = `${ev?.name || ''} ${ev?.description || ''} ${ev?.source || ''}`;
      if (ev?.whyVisit) return 4;
      if (ev?.category === 'festival' || MAJOR_EVENT_RE.test(text)) return 3;
      if (B2B_EXPO_RE.test(ev?.name || '')) return 1;
      return 2;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return String(a?.date || '').localeCompare(String(b?.date || ''));
  });
}

export function answerGuideQuestion({
  question,
  city,
  destinationLabel,
  startDate,
  endDate,
  guide,
  eventsData = [],
  countryFacts,
  packingList = [],
  itinerary = [],
}) {
  const q = String(question || '').toLowerCase();
  const stopNames = itinerary.flatMap((d) => (d.plan || []).map((p) => p.place)).filter(Boolean);

  if (/\b(food|eat|dish|street|cuisine|sweet|snack|drink|jalebi|poha|chole|kebab|breakfast|dinner|lunch|tea|chai|restaurant)\b/.test(q)) {
    const dishes = (guide.food?.famousDishes || []).slice(0, 3).map((d) => `• ${d.name}: ${d.note}`).join('\n');
    const street = (guide.food?.streetFood || []).slice(0, 2).map((d) => `• ${d.name}: ${d.note}`).join('\n');
    const places = (guide.food?.verifiedPlaces || []).slice(0, 3).map((p) => `• ${p.place} (${p.area}) — ${p.tryFor}`).join('\n');
    return [
      `Famous local food in ${city}:`,
      dishes,
      street ? `\nStreet eats:\n${street}` : '',
      places ? `\nWhere to try:\n${places}` : '',
      guide.food?.drinks?.length ? `\nLocal drinks: ${guide.food.drinks.slice(0, 2).join('; ')}.` : '',
    ].filter(Boolean).join('\n');
  }

  if (/\b(festival|event|fair|expo|lohri|sankranti|republic|book fair|january|december|celebrat|happening|holiday)\b/.test(q)) {
    const orderedEvents = prioritizeGuideEvents(eventsData);
    if (orderedEvents.length) {
      const list = orderedEvents.slice(0, 6).map((ev) =>
        `• ${ev.name} — ${ev.duration || ev.date}${ev.venue ? ` @ ${ev.venue}` : ''}${ev.whyVisit ? ` (${ev.whyVisit})` : ''}`,
      ).join('\n');
      return `Verified events & observances in ${city} (${startDate || 'your trip'}${endDate ? ` to ${endDate}` : ''}):\n${list}`;
    }
    return `No verified dated listings were returned between ${startDate || 'start'} and ${endDate || 'end'} in ${city}. Try refreshing the Live Local Events section above or expanding your search categories.`;
  }

  if (/\b(shop|market|bazaar|buy|chandni|sarojini|dilli haat|janpath|souvenir|clothes|book)\b/.test(q)) {
    const mkts = (guide.markets || []).slice(0, 4).map((m) =>
      `• ${m.name} (${m.location}): Famous for ${m.famousFor}. Buy: ${m.whatToBuy}. Tip: ${m.advice}`,
    ).join('\n');
    return `Top shopping markets in ${city}:\n${mkts}`;
  }

  if (/\b(culture|tradition|language|phrase|speak|hindi|dress|etiquette|custom|manners|tipping|greet)\b/.test(q)) {
    const langs = (guide.culture?.languages || []).join('; ');
    const phrases = (guide.culture?.phrases || []).slice(0, 3).map((p) => `• "${p.phrase}" (${p.meaning})`).join('\n');
    const customs = (guide.culture?.traditionsAndCustoms || []).slice(0, 3).map((c) => `• ${c}`).join('\n');
    return [
      `Language & Culture in ${city}:`,
      `Languages: ${langs}`,
      phrases ? `\nUseful phrases:\n${phrases}` : '',
      customs ? `\nCustoms & etiquette:\n${customs}` : '',
    ].filter(Boolean).join('\n');
  }

  if (/\b(rule|law|safe|scam|avoid|emergency|police|ambulance|metro|photo|drone|helpline|restriction)\b/.test(q)) {
    const laws = (guide.safety?.officialLaws || []).slice(0, 3).map((r) => `• ${r}`).join('\n');
    const avoid = (guide.safety?.avoid || []).slice(0, 2).map((r) => `• ${r}`).join('\n');
    const emergency = countryFacts
      ? `Emergency Dispatch (${countryFacts.countryName}): Police ${countryFacts.police}, Ambulance ${countryFacts.ambulance}, Fire ${countryFacts.fire}${countryFacts.touristHelpline ? `, Tourist Helpline ${countryFacts.touristHelpline}` : ''}.`
      : '';
    return [
      `Rules, Laws & Safety in ${city}:`,
      laws,
      avoid ? `\nAvoid / Scam alerts:\n${avoid}` : '',
      emergency ? `\n${emergency}` : '',
    ].filter(Boolean).join('\n');
  }

  if (/\b(pack|weather|cloth|cold|fog|rain|jacket|forecast|temp)\b/.test(q)) {
    return `Packing & Forecast for ${city}${startDate ? ` (${startDate})` : ''}:\n${packingList.map((i) => `• ${i}`).join('\n')}${guide.safety?.carryItems?.length ? `\nEssentials to carry: ${guide.safety.carryItems.join('; ')}.` : ''}`;
  }

  if (/\b(itinerary|day|plan|schedule|stop|visit|route)\b/.test(q)) {
    if (itinerary.length) {
      const daysText = itinerary.map((d) =>
        `• ${d.day}: ${(d.plan || []).map((p) => p.place).filter(Boolean).join(' → ')}`,
      ).join('\n');
      return `Your saved ${city} day-by-day plan:\n${daysText}`;
    }
    return `Your ${destinationLabel} itinerary spots will appear here once stops are loaded.`;
  }

  const orderedEvents = prioritizeGuideEvents(eventsData);
  // Helpful multi-topic overview specific to destination & dates rather than generic one-liner
  return [
    `Quick ${city} Trip Snapshot (${startDate || 'your trip'}${endDate ? ` – ${endDate}` : ''}):`,
    `• Must-try dishes: ${(guide.food?.famousDishes || []).slice(0, 3).map((d) => d.name).join(', ')}`,
    `• Key markets: ${(guide.markets || []).slice(0, 3).map((m) => m.name).join(', ')}`,
    orderedEvents.length
      ? `• Matching events/festivals: ${orderedEvents.slice(0, 3).map((e) => `${e.name} (${e.date})`).join(', ')}`
      : `• Itinerary highlights: ${stopNames.slice(0, 4).join(', ') || city}`,
    `• Ask specifically about Food, Markets, Culture/Phrases, Rules/Safety, Packing, or Day-by-Day Stops.`,
  ].join('\n');
}
