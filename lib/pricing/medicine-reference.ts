type MedicineReference = {
  effects: string | null;
  response: string | null;
  cautions: string | null;
  interactions: string | null;
  sources: readonly string[];
};

const references: Readonly<Record<string, MedicineReference>> = {
  "paracetamol": {
    effects: "Side effects are uncommon at the recommended dose. A serious allergic reaction is rare.",
    response: "Trouble breathing or swelling of the lips, tongue or throat needs emergency care.",
    cautions: "Other products containing paracetamol, including some cold remedies, can cause an accidental overdose.",
    interactions: "Regular use with warfarin can raise bleeding risk.",
    sources: ["https://www.nhs.uk/medicines/paracetamol-for-adults/"],
  },
  "aceclofenac-paracetamol": {
    effects: "For aceclofenac, indigestion and nausea can occur. Stomach bleeding is less common but serious.",
    response: "Vomiting blood or passing black, tarry stools can signal bleeding. Seek urgent medical care.",
    cautions: "The aceclofenac leaflet flags a history of stomach ulcers or bleeding. Duplicate paracetamol products can cause overdose.",
    interactions: "Warfarin and other anti-inflammatory painkillers, such as ibuprofen, can raise the risk of bleeding.",
    sources: ["https://www.medicines.org.uk/emc/product/6578/pil","https://www.nhs.uk/medicines/paracetamol-for-adults/"],
  },
  "ibuprofen-paracetamol": {
    effects: "Ibuprofen can cause indigestion or nausea. Stomach bleeding and serious allergic reactions are uncommon but serious.",
    response: "Vomiting blood or passing black, tarry stools can signal bleeding. Seek urgent medical care.",
    cautions: "A history of stomach ulcers and other products containing paracetamol matter because of bleeding and overdose risks.",
    interactions: "Warfarin and other anti-inflammatory painkillers can increase bleeding risk.",
    sources: ["https://www.medicines.org.uk/emc/medicine/23856","https://www.nhs.uk/medicines/nsaids/","https://www.nhs.uk/medicines/paracetamol-for-adults/"],
  },
  "diclofenac": {
    effects: "Indigestion, nausea or headache can occur. Stomach bleeding is a serious possible effect.",
    response: "Vomiting blood or passing black, tarry stools can signal bleeding. Seek urgent medical care.",
    cautions: "Past stomach ulcers or bleeding and previous allergic reactions to anti-inflammatory painkillers need review.",
    interactions: "Warfarin, aspirin and other anti-inflammatory painkillers can raise bleeding risk.",
    sources: ["https://www.nhs.uk/medicines/diclofenac/","https://www.nhs.uk/medicines/nsaids/"],
  },
  "aspirin": {
    effects: "Indigestion and easier bruising or bleeding can occur. Serious bleeding is less common.",
    response: "Vomiting blood or passing black, tarry stools can signal bleeding. Seek urgent medical care.",
    cautions: "A history of stomach ulcers or bleeding needs review.",
    interactions: "Blood thinners such as warfarin, and anti-inflammatory painkillers such as ibuprofen, can increase bleeding risk.",
    sources: ["https://www.nhs.uk/medicines/aspirin/","https://www.nhs.uk/medicines/anticoagulants/considerations/"],
  },
  "amlodipine": {
    effects: "Headache, dizziness, flushing and swollen ankles can occur.",
    response: "A pharmacist or doctor can help if dizziness or ankle swelling persists.",
    cautions: "Grapefruit or its juice can increase side effects.",
    interactions: "Simvastatin is an interaction to flag with a pharmacist.",
    sources: ["https://www.nhs.uk/medicines/amlodipine/"],
  },
  "atorvastatin": {
    effects: "Nausea, indigestion or diarrhoea can occur. Unexplained muscle symptoms can sometimes signal a serious problem.",
    response: "Contact a doctor promptly about unexplained muscle pain or weakness.",
    cautions: "Large amounts of grapefruit juice can increase side-effect risk.",
    interactions: "Some antibiotics and antifungals can increase the risk of side effects.",
    sources: ["https://www.nhs.uk/medicines/atorvastatin/"],
  },
  "losartan": {
    effects: "Dizziness can occur, especially when first taking it.",
    response: "Ask a pharmacist or doctor if dizziness persists or recurs.",
    cautions: "Potassium-based salt substitutes can raise blood potassium.",
    interactions: "Potassium supplements and anti-inflammatory painkillers such as ibuprofen need an interaction check.",
    sources: ["https://www.nhs.uk/medicines/losartan/"],
  },
  "telmisartan": {
    effects: "Dizziness can occur. The label also warns about high blood potassium and kidney problems.",
    response: "Ask a doctor or pharmacist if dizziness persists. Fainting needs prompt medical assessment.",
    cautions: "The label warns about use during pregnancy and about potassium-based salt substitutes.",
    interactions: "Potassium supplements and anti-inflammatory painkillers such as ibuprofen need an interaction check.",
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d45da80a-58c3-4461-adf6-a85531c09eb8"],
  },
  "omeprazole": {
    effects: "Headache, nausea and diarrhoea can occur. A serious allergic reaction is rare.",
    response: "Trouble breathing or swelling of the lips, tongue or throat needs emergency care.",
    cautions: "St John’s wort can make omeprazole less effective.",
    interactions: "Omeprazole can affect how clopidogrel works. Warfarin and some HIV medicines also need a check.",
    sources: ["https://www.nhs.uk/medicines/omeprazole/"],
  },
  "pantoprazole": {
    effects: "The NHS lists no common side effects. Headache and diarrhoea can occur in some people.",
    response: "Trouble breathing or swelling of the lips, tongue or throat needs emergency care.",
    cautions: "St John’s wort can make pantoprazole less effective.",
    interactions: "Methotrexate, warfarin and certain HIV or antifungal medicines need an interaction check.",
    sources: ["https://www.nhs.uk/medicines/pantoprazole/side-effects-of-pantoprazole/","https://www.nhs.uk/medicines/pantoprazole/taking-pantoprazole-with-other-medicines-and-herbal-supplements/"],
  },
  "rabeprazole": {
    effects: "Headache and diarrhoea were reported in trials. Persistent diarrhoea can signal a more serious problem.",
    response: "Contact a doctor if diarrhoea persists or is severe.",
    cautions: "The label lists a prior allergic reaction to rabeprazole or related medicines as a reason it may be unsuitable.",
    interactions: "The label lists rilpivirine, an HIV medicine, as incompatible. Warfarin also needs an interaction check.",
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5d103551-978f-472a-9c62-51e6e4dea068"],
  },
  "levocetirizine": {
    effects: "Sleepiness and tiredness can occur.",
    response: "Ask a pharmacist or doctor if sleepiness interferes with daily activities.",
    cautions: "Alcohol can worsen sleepiness. The label flags driving or operating machinery because alertness may be reduced.",
    interactions: "Other medicines that cause sleepiness can add to that effect.",
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c79d3668-5243-4627-ad2b-cc7c045df120"],
  },
  "montelukast-levocetirizine": {
    effects: "Levocetirizine can cause sleepiness. Montelukast has a warning about serious mood or behaviour changes, including suicidal thoughts.",
    response: "Contact a clinician promptly about new mood or behaviour changes. Suicidal thoughts require urgent help.",
    cautions: "Alcohol can make the sleepiness from levocetirizine worse.",
    interactions: "Medicines that cause sleepiness can add to the effect of levocetirizine.",
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c79d3668-5243-4627-ad2b-cc7c045df120","https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ecaa9b4b-5941-4af5-930c-35e9f3b2b4ba"],
  },
  "folic-acid": {
    effects: "Nausea, bloating or loss of appetite can occur. A serious allergic reaction is rare.",
    response: "Trouble breathing or swelling of the lips, tongue or throat needs emergency care.",
    cautions: "Untreated vitamin B12 deficiency needs review because folic acid can mask some signs.",
    interactions: "Phenytoin and other seizure medicines, and methotrexate, need a pharmacist or doctor to check the combination.",
    sources: ["https://www.nhs.uk/medicines/folic-acid/"],
  },
  "oral-rehydration-salts": {
    effects: null,
    response: "If vomiting repeatedly prevents keeping fluids down, seek medical advice.",
    cautions: "The WHO-formula sachet needs the amount of water stated on its packet. An overly concentrated mixture can be unsafe.",
    interactions: null,
    sources: ["https://iris.who.int/bitstream/10665/69227/1/WHO_FCH_CAH_06.1.pdf","https://medicalguidelines.msf.org/en/viewport/EssDr/english/oral-rehydration-salts-ors-16684387.html"],
  },
};

export function medicineReference(id: string): MedicineReference | undefined {
  const key = ["dolo-650-15", "paracetamol-650-15", "paracetamol-500-10"].includes(id) ? "paracetamol" : id;
  return Object.hasOwn(references, key) ? references[key] : undefined;
}
