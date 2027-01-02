// English text on the left, Marathi on the right. Add more lines here any time.
const WORDS = {
  'Your next home in Pune': 'पुण्यात तुमचं नवं घर',
  'Buy or rent': 'खरेदी किंवा भाडं',
  'Contact agents directly': 'एजंटशी थेट बोला',
  'Free to list right now': 'सध्या लिस्टिंग मोफत',
  'Browse homes': 'घरं पहा',
  'Use my location': '\u092E\u093E\u091D\u0902 \u0920\u093F\u0915\u093E\u0923 \u0935\u093E\u092A\u0930\u093E', 'All areas': '\u0938\u0930\u094D\u0935 \u092D\u093E\u0917',
  'Discover properties to buy or rent, with local listings and direct connections to property owners and agents.': 'खरेदी किंवा भाड्यासाठी स्थानिक प्रॉपर्टी पहा आणि मालक व एजंटशी थेट बोला.',
  'Find your match in the neighbourhoods you love.': 'तुमच्या आवडत्या भागात योग्य प्रॉपर्टी शोधा.',
  'Bedrooms': 'बेडरूम', 'Min price': 'किमान किंमत', 'Sort by': 'क्रम', 'Any': 'कोणतेही',
  'Login': 'लॉगिन', 'Register': 'नोंदणी', 'Logout': 'बाहेर पडा', 'List property': 'प्रॉपर्टी टाका', 'List your property': 'तुमची प्रॉपर्टी टाका',
  'Agent Dashboard': 'एजंट डॅशबोर्ड', 'Customer Dashboard': 'ग्राहक डॅशबोर्ड', 'Admin Panel': 'अ‍ॅडमिन', 'My Profile': 'माझी माहिती',
  'Find a place': 'शोधा तुमचं', 'to': 'हक्काचं', 'call home.': 'घर.',
  'Buy': 'खरेदी', 'Rent': 'भाड्याने', 'All properties': 'सर्व प्रॉपर्टी', 'Search': 'शोधा', 'Reset': 'रीसेट',
  'LOCATION / KEYWORD': 'ठिकाण / शब्द', 'Area, city or property': 'भाग, शहर किंवा प्रॉपर्टी', 'PROPERTY TYPE': 'प्रॉपर्टी प्रकार', 'Property type': 'प्रॉपर्टी प्रकार',
  'All types': 'सर्व प्रकार', 'MAX PRICE (₹)': 'कमाल किंमत (₹)', 'Any price': 'कोणतीही किंमत', 'Newest': 'नवीन आधी',
  'Price: low to high': 'किंमत: कमी ते जास्त', 'Price: high to low': 'किंमत: जास्त ते कमी',
  'Apartment': 'फ्लॅट', 'Villa': 'व्हिला', 'House': 'घर', 'Plot': 'प्लॉट', 'Farm land': 'शेतजमीन', 'Shop': 'दुकान', 'Mall shop': 'मॉल दुकान',
  'Office': 'ऑफिस', 'Commercial': 'व्यावसायिक', 'Godown': 'गोदाम', 'Hotel room': 'हॉटेल रूम', 'PG': 'पीजी',
  'Popular in Pune:': 'पुण्यातील लोकप्रिय भाग:', 'Explore properties': 'प्रॉपर्टी पहा', 'Similar properties': 'अशाच प्रॉपर्टी',
  'How it works': 'हे कसं चालतं', 'Plans for property agents': 'एजंटसाठी प्लॅन', 'Free': 'मोफत',
  'Send Property Enquiry': 'चौकशी पाठवा', 'Your full name': 'तुमचं पूर्ण नाव', 'Your email': 'तुमचा ईमेल', 'Your phone number': 'तुमचा मोबाईल नंबर',
  'Write your message (optional)': 'तुमचा संदेश (ऐच्छिक)', 'Home loan EMI': 'गृहकर्ज EMI', 'Share on WhatsApp': 'WhatsApp वर पाठवा',
  'Copy link': 'लिंक कॉपी करा', 'Report listing': 'तक्रार करा', 'Add to compare': 'तुलनेत जोडा', 'View area on map': 'नकाशावर पहा',
  'I need a property': 'मला घर पाहिजे', 'Tell us what you need': 'तुम्हाला काय हवं आहे ते सांगा',
  'Agents will call you with matching properties.': 'एजंट योग्य प्रॉपर्टीसाठी तुम्हाला फोन करतील.',
  'Your name': 'तुमचं नाव', 'Mobile number': 'मोबाईल नंबर', 'I want to': 'मला करायचं आहे', 'Area': 'भाग', 'Budget in rupees': 'बजेट (रुपये)',
  'I agree that GharJod may share my name and number with property agents.': 'माझं नाव आणि नंबर प्रॉपर्टी एजंटना देण्यास माझी संमती आहे.',
  'Send my requirement': 'माझी गरज पाठवा',
  'Explore': 'पहा', 'Properties': 'प्रॉपर्टी', 'Agent plans': 'एजंट प्लॅन', 'Contact': 'संपर्क', 'Legal': 'कायदेशीर',
  'Privacy Policy': 'गोपनीयता धोरण', 'Terms of Use': 'वापराच्या अटी', 'Refunds': 'परतावा', 'About and Contact': 'आमच्याबद्दल आणि संपर्क'
};

function translate(node) {
  if (node.nodeType === 3) {
    const key = node.nodeValue.trim();
    if (!Object.hasOwn(WORDS, key)) return;
    const parent = node.parentElement;
    // keep the English value of a dropdown choice so filters still work
    if (parent?.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.setAttribute('value', key);
    node.nodeValue = node.nodeValue.replace(key, () => WORDS[key]);
  } else if (node.nodeType === 1) {
    const hint = node.getAttribute('placeholder');
    if (hint && Object.hasOwn(WORDS, hint)) node.setAttribute('placeholder', WORDS[hint]);
    node.childNodes.forEach(translate);
  }
}

export function translatePage() {
  document.documentElement.lang = 'mr';
  translate(document.body);
  const watcher = new MutationObserver(changes => changes.forEach(c => (c.type === 'childList' ? c.addedNodes.forEach(translate) : translate(c.target))));
  watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => watcher.disconnect();
}
