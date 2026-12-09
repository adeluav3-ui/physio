// Public service pages (/services/<slug>): one per discipline, written for the
// searches people make ("online physiotherapy in Nigeria", "speech therapist Lagos").
// Keep the wording general and honest about what can and cannot be done online.

export type Service = {
    slug: string;
    /** Matches the discipline key used on professionals' profiles. */
    discipline: "PHYSIOTHERAPY" | "OCCUPATIONAL_THERAPY" | "SPEECH_THERAPY" | "PROSTHETICS" | "ORTHOTICS";
    name: string;
    specialist: string;
    specialists: string;
    title: string;
    description: string;
    headline: string;
    intro: string;
    helpsWith: string[];
    online: string[];
    inPerson: string;
    faqs: { q: string; a: string }[];
};

export const SERVICES: Service[] = [
    {
        slug: "physiotherapy",
        discipline: "PHYSIOTHERAPY",
        name: "Physiotherapy",
        specialist: "physiotherapist",
        specialists: "physiotherapists",
        title: "Online physiotherapy in Nigeria",
        description:
            "Book a licensed, MRTB-verified physiotherapist online in Nigeria. Get assessed by video, then follow a personal exercise plan at home for back pain, neck pain, sports injuries, stroke recovery and more.",
        headline: "Online physiotherapy, from licensed physiotherapists in Nigeria",
        intro:
            "Physiotherapy helps you move with less pain, recover from injury or surgery, and get back to the things you need to do. With Rehab360 you see a licensed physiotherapist by video, audio or chat from home, then follow an exercise plan on your phone, with guidance between sessions.",
        helpsWith: [
            "Low back pain and neck pain",
            "Knee, hip, ankle and shoulder pain",
            "Sports injuries, sprains and strains",
            "Recovery after a fracture or surgery",
            "Stroke and other neurological conditions",
            "Arthritis and joint stiffness",
            "Posture problems and work-related aches",
            "Balance problems and fear of falling",
        ],
        online: [
            "An assessment of your symptoms, history and how you move",
            "A clear explanation of what is going on and what to expect",
            "A personal home exercise programme with animated demonstrations",
            "Follow-up sessions to check progress and adjust your plan",
            "Messaging with your physiotherapist when you are unsure",
        ],
        inPerson:
            "Some problems need hands-on treatment, imaging or a doctor's review. If your physiotherapist thinks you need to be seen in person, they will tell you and help you decide where to go.",
        faqs: [
            { q: "Does online physiotherapy work?", a: "For many common problems, such as back pain, neck pain and recovery after injury, the most important part of physiotherapy is the right exercise and advice. An online physiotherapist can assess how you move by video, explain your problem and guide your exercises. If you need hands-on care, they will tell you." },
            { q: "Are the physiotherapists licensed?", a: "Yes. Every physiotherapist on Rehab360 is checked against the Medical Rehabilitation Therapists (Registration) Board of Nigeria (MRTB) register before they can see patients." },
            { q: "What do I need for a session?", a: "A phone or computer with a camera, a stable internet connection, and enough space to move. Wear comfortable clothes so your physiotherapist can see the area that hurts." },
            { q: "Can I book for a family member?", a: "Yes. You can book for someone you care for, such as a parent or a child, and join the session with them." },
        ],
    },
    {
        slug: "occupational-therapy",
        discipline: "OCCUPATIONAL_THERAPY",
        name: "Occupational therapy",
        specialist: "occupational therapist",
        specialists: "occupational therapists",
        title: "Online occupational therapy in Nigeria",
        description:
            "See a licensed occupational therapist online in Nigeria. Get help with daily tasks, work, school and independence after illness, injury or disability, for adults and children.",
        headline: "Occupational therapy online: help with everyday life",
        intro:
            "Occupational therapy helps people do the everyday things that matter to them: washing and dressing, cooking, working, studying and playing. An occupational therapist looks at what is making these tasks hard and finds practical ways to make them easier.",
        helpsWith: [
            "Getting back to daily tasks after a stroke or injury",
            "Hand and arm problems that affect writing, eating or dressing",
            "Children's development, handwriting and play",
            "Living with arthritis, chronic pain or fatigue",
            "Returning to work or school",
            "Making the home safer and easier to manage",
        ],
        online: [
            "An assessment of the tasks you find hard and why",
            "Practical strategies, routines and exercises",
            "Advice on equipment and changes at home, using your camera to look around",
            "Guidance for family members and carers",
            "Follow-up sessions as you make progress",
        ],
        inPerson:
            "Some assessments, such as fitting equipment or detailed testing, are better done face to face. Your occupational therapist will tell you if that applies to you.",
        faqs: [
            { q: "What is the difference between physiotherapy and occupational therapy?", a: "Physiotherapy focuses on movement, strength and pain. Occupational therapy focuses on the everyday tasks you want to do, and on adapting how you do them or the space you do them in. Many people benefit from both." },
            { q: "Can occupational therapy help my child?", a: "Yes. Occupational therapists help children with things like handwriting, coordination, self-care and play. You join the session with your child." },
            { q: "Do I need a referral?", a: "No. You can book directly. If you have a referral letter or reports from a doctor, you can share them with your occupational therapist." },
        ],
    },
    {
        slug: "speech-therapy",
        discipline: "SPEECH_THERAPY",
        name: "Speech and language therapy",
        specialist: "speech and language therapist",
        specialists: "speech and language therapists",
        title: "Online speech therapy in Nigeria",
        description:
            "Book a licensed speech and language therapist online in Nigeria for children and adults: speech delay, stammering, language difficulties, voice problems and recovery after a stroke.",
        headline: "Speech and language therapy online, for children and adults",
        intro:
            "Speech and language therapists help with speaking, understanding, reading and voice. They work with children whose speech or language is developing more slowly, and with adults whose communication has changed after a stroke, an injury or an illness.",
        helpsWith: [
            "Late talking and speech delay in children",
            "Unclear speech and pronunciation",
            "Stammering (stuttering)",
            "Understanding and using language",
            "Communication difficulties linked to autism",
            "Speech and language problems after a stroke or brain injury",
            "Voice problems, such as hoarseness",
        ],
        online: [
            "An assessment of speech, language or voice",
            "Therapy activities you practise in the session and at home",
            "Coaching for parents and carers so practice continues every day",
            "Regular reviews to track progress",
        ],
        inPerson:
            "Swallowing difficulties often need an assessment in person, sometimes in hospital. If you or the person you care for has trouble swallowing, coughing when eating or chest infections, tell your therapist and seek medical advice.",
        faqs: [
            { q: "Does speech therapy work online?", a: "Speech and language therapy is well suited to video sessions, because so much of it is talking, listening and practising together. Children often enjoy the activities on screen, with a parent beside them." },
            { q: "When should I worry about my child's speech?", a: "If your child is not using words by around 18 months, is not putting two words together by about two years, or is hard for family to understand by about three years, it is worth speaking to a speech and language therapist." },
            { q: "Can adults have speech therapy after a stroke?", a: "Yes. Therapy can help adults rebuild speech and language after a stroke or brain injury, and help families communicate with them in the meantime." },
        ],
    },
    {
        slug: "prosthetics",
        discipline: "PROSTHETICS",
        name: "Prosthetics",
        specialist: "prosthetist",
        specialists: "prosthetists",
        title: "Prosthetist consultations online in Nigeria",
        description:
            "Talk to a licensed prosthetist online in Nigeria about artificial limbs: advice before and after amputation, problems with an existing prosthesis, and follow-up care.",
        headline: "Prosthetics advice and follow-up, online",
        intro:
            "A prosthetist designs and fits artificial limbs and helps you use them well. An online consultation is a good place to start: you can get advice before or after an amputation, talk through options, and get help with a prosthesis that is not working well.",
        helpsWith: [
            "Planning for a first prosthesis after an amputation",
            "Advice on caring for the residual limb (stump)",
            "Discomfort, sores or a poor fit with an existing prosthesis",
            "Walking and getting about with a prosthesis",
            "Questions about prosthesis options and costs",
        ],
        online: [
            "A consultation about your situation and goals",
            "A visual check of your residual limb and prosthesis on camera",
            "Advice on skin care, socks, liners and daily use",
            "Guidance on next steps and what to expect from a fitting",
        ],
        inPerson:
            "Measuring, casting, fitting and adjusting a prosthesis must be done in person at a clinic. Your prosthetist will explain what is needed and how to arrange it.",
        faqs: [
            { q: "Can I get a prosthesis online?", a: "No. A prosthesis has to be measured and fitted in person. An online consultation helps you get advice, understand your options and prepare, and it is useful for follow-up and solving problems." },
            { q: "My prosthesis hurts. Can an online session help?", a: "Often, yes. A prosthetist can look at the fit and your skin on camera, suggest changes such as sock thickness, and tell you whether it needs adjusting in a clinic." },
        ],
    },
    {
        slug: "orthotics",
        discipline: "ORTHOTICS",
        name: "Orthotics",
        specialist: "orthotist",
        specialists: "orthotists",
        title: "Orthotist consultations online in Nigeria",
        description:
            "Talk to a licensed orthotist online in Nigeria about braces, splints, supports and foot insoles: advice on what you need, and help with one that is not working.",
        headline: "Orthotics advice online: braces, splints and insoles",
        intro:
            "An orthotist provides braces, splints, supports and insoles that help joints and muscles work better, reduce pain or protect an injury. An online consultation helps you understand what you need and get the most from the orthosis you have.",
        helpsWith: [
            "Flat feet, foot pain and the need for insoles",
            "Ankle, knee and wrist braces",
            "Splints for children with cerebral palsy or other conditions",
            "Foot drop after a stroke or nerve injury",
            "Back and neck supports",
            "Problems with the fit or comfort of an existing orthosis",
        ],
        online: [
            "A consultation about your problem and what an orthosis could do",
            "A visual check of how you walk or use your current orthosis",
            "Advice on wearing, caring for and getting used to an orthosis",
            "Guidance on when and where to get one made or adjusted",
        ],
        inPerson:
            "Custom orthoses need measuring or casting and fitting in person. Your orthotist will tell you when that is needed.",
        faqs: [
            { q: "Do I need a custom orthosis or can I buy one?", a: "It depends on the problem. Some people do well with an off-the-shelf support; others need one made for them. An orthotist can help you decide before you spend money." },
            { q: "Can orthotics help my child?", a: "Yes. Orthoses such as ankle-foot splints are often part of care for children with conditions like cerebral palsy. An orthotist can advise on fit and when a new one is needed as your child grows." },
        ],
    },
];

export const serviceBySlug = (slug: string) => SERVICES.find(s => s.slug === slug);
