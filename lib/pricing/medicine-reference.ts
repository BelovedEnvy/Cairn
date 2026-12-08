type MedicineReference = {
  whatItDoes: string;
  prescription?: "H";
  effects: readonly string[] | null;
  response: readonly string[] | null;
  cautions: readonly string[] | null;
  interactions: readonly string[] | null;
  sources: readonly string[];
  checkedOn?: string;
};

const references: Readonly<Record<string, MedicineReference>> = {
  levothyroxine: {
    whatItDoes: "Replaces thyroid hormone when your thyroid does not make enough.",
    effects: ["Headache, sweating and trouble sleeping can occur, especially if the dose is too high."],
    response: ["Tell your doctor or pharmacist about persistent side effects. Get urgent help for serious symptoms such as a new irregular heartbeat or difficulty breathing."],
    cautions: ["Food and drinks containing caffeine can affect absorption. Ask your pharmacist how to time your exact product."],
    interactions: ["Ask a pharmacist to check calcium, iron, antacids, and medicines such as omeprazole or carbamazepine."],
    sources: ["https://www.nhs.uk/medicines/levothyroxine/"],
    checkedOn: "2026-12-08",
  },
  cetirizine: {
    whatItDoes: "Reduces allergy symptoms by blocking a signal called histamine.",
    effects: ["Sleepiness, headache and dry mouth can occur."],
    response: ["Ask a pharmacist about side effects that persist. Get urgent help for trouble breathing or swelling of the mouth or throat."],
    cautions: ["Avoid driving or operating machinery if you feel sleepy or dizzy."],
    interactions: ["Ask a pharmacist to check other medicines that cause drowsiness, dry mouth or trouble passing urine."],
    sources: ["https://www.nhs.uk/medicines/cetirizine/", "https://www.nhs.uk/medicines/cetirizine/side-effects-of-cetirizine/", "https://www.nhs.uk/medicines/cetirizine/taking-cetirizine-with-other-medicines-and-herbal-supplements/"],
    checkedOn: "2026-12-08",
  },
  azithromycin: {
    whatItDoes: "An antibiotic used for certain bacterial infections.",
    effects: ["Nausea, diarrhoea and changes in taste can occur."],
    response: ["Seek urgent advice for a new irregular heartbeat or severe diarrhoea that contains blood or mucus."],
    cautions: ["Avoid driving or using machinery if you feel dizzy or unusually tired."],
    interactions: ["Ask a pharmacist to check antacids, blood thinners and medicines that can affect heart rhythm, such as amiodarone."],
    sources: ["https://www.nhs.uk/medicines/azithromycin/about-azithromycin/", "https://www.nhs.uk/medicines/azithromycin/side-effects-of-azithromycin/", "https://www.nhs.uk/medicines/azithromycin/taking-azithromycin-with-other-medicines-and-herbal-supplements/"],
    checkedOn: "2026-12-08",
  },
  "paracetamol": {
    whatItDoes: "Paracetamol relieves pain and lowers fever.",
    effects: ["Side effects are uncommon at recommended doses."],
    response: ["Trouble breathing or swelling of the lips, tongue or throat needs emergency care."],
    cautions: ["Other products containing paracetamol, including some cold remedies, can cause an accidental overdose."],
    interactions: ["Regular use with warfarin can raise bleeding risk."],
    sources: ["https://www.nhs.uk/medicines/paracetamol-for-adults/"],
  },
  "aceclofenac-paracetamol": {
    whatItDoes: "Aceclofenac reduces pain and swelling, and paracetamol adds pain relief.",
    effects: ["For aceclofenac, indigestion and nausea can occur. Stomach bleeding is less common but serious."],
    response: ["Vomiting blood or passing black, tarry stools can signal bleeding. Seek urgent medical care."],
    cautions: ["The aceclofenac leaflet flags a history of stomach ulcers or bleeding. Duplicate paracetamol products can cause overdose."],
    interactions: ["Warfarin and other anti-inflammatory painkillers, such as ibuprofen, can raise the risk of bleeding."],
    sources: ["https://www.medicines.org.uk/emc/product/6578/pil","https://www.nhs.uk/medicines/paracetamol-for-adults/"],
  },
  "ibuprofen-paracetamol": {
    whatItDoes: "Ibuprofen reduces pain and swelling, and paracetamol helps relieve pain and fever.",
    effects: ["Indigestion or stomach pain","Feeling or being sick","Headache","Dizziness","Diarrhoea or constipation"],
    response: ["Vomiting blood or passing black, tarry stools needs urgent medical care.","Trouble breathing or sudden swelling of the face or throat needs emergency care.","Persistent or severe stomach pain needs medical assessment."],
    cautions: ["Past stomach ulcers or bleeding.","Past allergy to aspirin or anti-inflammatory painkillers.","Kidney, liver, or heart problems.","Other products containing paracetamol can lead to an accidental overdose."],
    interactions: ["Warfarin and other blood thinners can increase bleeding risk.","Other anti-inflammatory painkillers can increase the risk of stomach bleeding.","Blood-pressure medicines and water tablets need an interaction check."],
    sources: ["https://www.medicines.org.uk/emc/medicine/23856","https://www.nhs.uk/medicines/ibuprofen-for-adults/","https://www.nhs.uk/medicines/nsaids/"],
  },
  "diclofenac": {
    prescription: "H",
    whatItDoes: "Diclofenac reduces pain and swelling.",
    effects: ["Feeling or being sick","Stomach pain or indigestion","Headache","Dizziness","Diarrhoea"],
    response: ["Vomiting blood or passing black, tarry stools needs urgent medical care.","Chest pain or severe trouble breathing needs emergency care.","Severe or ongoing stomach pain needs prompt medical assessment."],
    cautions: ["Past stomach ulcers or bleeding.","Past allergy to aspirin or anti-inflammatory painkillers.","Heart disease, a previous stroke, or kidney problems."],
    interactions: ["Warfarin and other blood thinners can increase bleeding risk.","Aspirin or other anti-inflammatory painkillers can increase side-effect risk.","Blood-pressure medicines and water tablets need an interaction check."],
    sources: ["https://www.nhs.uk/medicines/diclofenac/","https://www.nhs.uk/medicines/nsaids/"],
  },
  "aspirin": {
    whatItDoes: "Low-dose aspirin makes platelets less likely to stick together and form clots.",
    effects: ["Indigestion","Bruising more easily","Bleeding that takes longer to stop"],
    response: ["Vomiting blood or passing black, tarry stools can signal bleeding. Seek urgent medical care."],
    cautions: ["A history of stomach ulcers or bleeding needs review."],
    interactions: ["Blood thinners such as warfarin, and anti-inflammatory painkillers such as ibuprofen, can increase bleeding risk."],
    sources: ["https://www.nhs.uk/medicines/low-dose-aspirin/","https://www.nhs.uk/medicines/anticoagulants/considerations/"],
  },
  "amlodipine": {
    prescription: "H",
    whatItDoes: "Amlodipine relaxes blood vessels and lowers blood pressure.",
    effects: ["Headache","Dizziness","Flushing","Swollen ankles"],
    response: ["A pharmacist or doctor can help if dizziness or ankle swelling persists."],
    cautions: ["Grapefruit or its juice can increase side effects.","Alcohol can increase the risk of low blood pressure.","Low blood pressure or liver problems are worth discussing."],
    interactions: ["Simvastatin needs an interaction check.","Rifampicin or fluconazole can affect how amlodipine works.","Other blood-pressure medicines can add to its effect.","Ciclosporin or tacrolimus needs a prescriber’s review."],
    sources: ["https://www.nhs.uk/medicines/amlodipine/"],
  },
  "atorvastatin": {
    prescription: "H",
    whatItDoes: "Atorvastatin reduces the amount of cholesterol the liver makes.",
    effects: ["Feeling sick","Indigestion","Diarrhoea"],
    response: ["Contact a doctor promptly about unexplained muscle pain or weakness."],
    cautions: ["Large amounts of grapefruit juice can increase side effects.","Heavy alcohol use increases the risk of liver problems.","Pregnancy or plans for pregnancy need a prescriber’s review."],
    interactions: ["Clarithromycin and erythromycin need an interaction check.","Antifungals such as itraconazole can increase side effects.","Other cholesterol medicines such as fibrates need review.","Ciclosporin or warfarin should be flagged to the prescriber."],
    sources: ["https://www.nhs.uk/medicines/atorvastatin/"],
  },
  "losartan": {
    prescription: "H",
    whatItDoes: "Losartan relaxes blood vessels and lowers blood pressure.",
    effects: ["Dizziness can occur, especially when first taking it."],
    response: ["Ask a pharmacist or doctor if dizziness persists or recurs."],
    cautions: ["Potassium-based salt substitutes can raise blood potassium."],
    interactions: ["Potassium supplements and anti-inflammatory painkillers such as ibuprofen need an interaction check."],
    sources: ["https://www.nhs.uk/medicines/losartan/"],
  },
  "telmisartan": {
    prescription: "H",
    whatItDoes: "Telmisartan relaxes blood vessels and lowers blood pressure.",
    effects: null,
    response: ["Ask a doctor or pharmacist if dizziness persists. Fainting needs prompt medical assessment."],
    cautions: ["The label warns about use during pregnancy and about potassium-based salt substitutes."],
    interactions: ["Potassium supplements and anti-inflammatory painkillers such as ibuprofen need an interaction check."],
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d45da80a-58c3-4461-adf6-a85531c09eb8"],
  },
  "omeprazole": {
    prescription: "H",
    whatItDoes: "Omeprazole reduces stomach acid and is used for conditions involving excess stomach acid.",
    effects: ["Headache","Stomach pain","Feeling or being sick","Diarrhoea or constipation","Wind"],
    response: ["Trouble breathing or sudden swelling of the lips, tongue or throat needs emergency care.","Vomiting blood or passing black stools needs urgent medical care.","Report unexplained weight loss or difficulty swallowing promptly.","Contact a doctor promptly about a blistering or peeling rash."],
    cautions: ["A past allergy to omeprazole or a similar acid-reducing medicine.","Severe liver problems.","A past skin reaction to a similar acid-reducing medicine."],
    interactions: ["Clopidogrel may work less well.","Warfarin may need closer monitoring.","Nelfinavir, an HIV medicine, is listed as incompatible.","St John’s wort can make omeprazole less effective.","High-dose methotrexate needs a prescriber’s review."],
    sources: ["https://www.nhs.uk/medicines/omeprazole/","https://www.medicines.org.uk/emc/product/100313/pil"],
  },
  "pantoprazole": {
    prescription: "H",
    whatItDoes: "Pantoprazole reduces the amount of acid the stomach makes.",
    effects: ["The NHS lists no common side effects."],
    response: ["Trouble breathing or swelling of the lips, tongue or throat needs emergency care."],
    cautions: ["St John’s wort can make pantoprazole less effective."],
    interactions: ["Methotrexate, warfarin and certain HIV or antifungal medicines need an interaction check."],
    sources: ["https://www.nhs.uk/medicines/pantoprazole/side-effects-of-pantoprazole/","https://www.nhs.uk/medicines/pantoprazole/taking-pantoprazole-with-other-medicines-and-herbal-supplements/"],
  },
  "rabeprazole": {
    prescription: "H",
    whatItDoes: "Rabeprazole reduces the amount of acid the stomach makes.",
    effects: ["Headache","Diarrhoea"],
    response: ["Contact a doctor if diarrhoea persists or is severe."],
    cautions: ["The label lists a prior allergic reaction to rabeprazole or related medicines as a reason it may be unsuitable."],
    interactions: ["The label lists rilpivirine, an HIV medicine, as incompatible. Warfarin also needs an interaction check."],
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5d103551-978f-472a-9c62-51e6e4dea068"],
  },
  "levocetirizine": {
    whatItDoes: "Levocetirizine blocks histamine, a chemical involved in allergy symptoms.",
    effects: ["Sleepiness and tiredness can occur."],
    response: ["Ask a pharmacist or doctor if sleepiness interferes with daily activities."],
    cautions: ["Alcohol can worsen sleepiness. The label flags driving or operating machinery because alertness may be reduced."],
    interactions: ["Other medicines that cause sleepiness can add to that effect."],
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c79d3668-5243-4627-ad2b-cc7c045df120"],
  },
  "montelukast-levocetirizine": {
    whatItDoes: "Montelukast and levocetirizine block different signals involved in allergy symptoms.",
    effects: ["Sleepiness can occur with levocetirizine."],
    response: ["Contact a clinician promptly about new mood or behaviour changes. Suicidal thoughts require urgent help."],
    cautions: ["Alcohol can make the sleepiness from levocetirizine worse."],
    interactions: ["Medicines that cause sleepiness can add to the effect of levocetirizine."],
    sources: ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c79d3668-5243-4627-ad2b-cc7c045df120","https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ecaa9b4b-5941-4af5-930c-35e9f3b2b4ba"],
  },
  "folic-acid": {
    whatItDoes: "Folic acid is a form of vitamin B9 that helps the body make healthy red blood cells.",
    effects: ["Feeling sick","Bloating","Loss of appetite"],
    response: ["Trouble breathing or swelling of the lips, tongue or throat needs emergency care."],
    cautions: ["Untreated vitamin B12 deficiency needs review because folic acid can mask some signs."],
    interactions: ["Phenytoin and other seizure medicines, and methotrexate, need a pharmacist or doctor to check the combination."],
    sources: ["https://www.nhs.uk/medicines/folic-acid/"],
  },
  "oral-rehydration-salts": {
    whatItDoes: "Oral rehydration salts replace water and salts lost during diarrhoea.",
    effects: null,
    response: ["If vomiting repeatedly prevents keeping fluids down, seek medical advice."],
    cautions: ["The WHO-formula sachet needs the amount of water stated on its packet. An overly concentrated mixture can be unsafe."],
    interactions: null,
    sources: ["https://iris.who.int/bitstream/10665/69227/1/WHO_FCH_CAH_06.1.pdf","https://medicalguidelines.msf.org/en/viewport/EssDr/english/oral-rehydration-salts-ors-16684387.html"],
  },
};

export function medicineReference(id: string): MedicineReference | undefined {
  const key = id === "combiflam-20" ? "ibuprofen-paracetamol"
    : ["dolo-650-15", "paracetamol-650-15", "paracetamol-500-10", "guide-dolo-650", "guide-crocin-advance"].includes(id)
      ? "paracetamol"
      : ["guide-thyronorm", "guide-eltroxin"].includes(id) ? "levothyroxine"
      : ["guide-cetzine", "guide-okacet"].includes(id) ? "cetirizine"
      : id === "guide-azithral-500" ? "azithromycin"
      : id === "guide-omez" ? "omeprazole"
      : id === "guide-pan-40" ? "pantoprazole"
      : id === "guide-combiflam" ? "ibuprofen-paracetamol"
      : id;
  return Object.hasOwn(references, key) ? references[key] : undefined;
}
