// Structured metadata for Admission Scholar homepage & portal widgets
window.ADMISSION_PORTAL_META = {
  studyGoals: [
    {
      stream: 'Engineering',
      countLabel: '6,400+ Colleges',
      icon: 'gear',
      subLinks: [
        { label: 'BE / B.Tech', exam: 'JEE Main' },
        { label: 'ME / M.Tech', exam: 'GATE' },
        { label: 'B.Arch / Planning', exam: 'JEE Main' },
      ],
    },
    {
      stream: 'Management',
      countLabel: '7,200+ Colleges',
      icon: 'briefcase',
      subLinks: [
        { label: 'MBA / PGDM', exam: 'CAT' },
        { label: 'Executive MBA', exam: 'GMAT' },
        { label: 'PGDM HRM', exam: 'XAT' },
      ],
    },
    {
      stream: 'Medical',
      countLabel: '2,100+ Colleges',
      icon: 'pulse',
      subLinks: [
        { label: 'MBBS', exam: 'NEET UG' },
        { label: 'B.Sc Nursing', exam: 'AIIMS Nursing' },
        { label: 'MD / MS', exam: 'NEET PG' },
      ],
    },
    {
      stream: 'Law',
      countLabel: '1,450+ Colleges',
      icon: 'scale',
      subLinks: [
        { label: 'BA LL.B (Hons.)', exam: 'CLAT' },
        { label: 'LL.B (3 Year)', exam: 'NLSAT' },
        { label: 'NLU Delhi Track', exam: 'AILET' },
      ],
    },
    {
      stream: 'Arts & Science',
      countLabel: '9,800+ Colleges',
      icon: 'book',
      subLinks: [
        { label: 'B.A. (Hons.) Economics', exam: 'CUET UG' },
        { label: 'B.Sc (Hons.) Sciences', exam: 'CUET UG' },
        { label: 'Integrated Sciences', exam: 'CUET PG' },
      ],
    },
    {
      stream: 'Design',
      countLabel: '680+ Colleges',
      icon: 'pen',
      subLinks: [
        { label: 'B.Des', exam: 'UCEED' },
        { label: 'M.Des', exam: 'CEED' },
        { label: 'BS Data Science', exam: 'BS Qualifier' },
      ],
    },
  ],

  explorePrograms: [
    {
      key: 'ranking',
      title: 'Top Rankings',
      subtitle: 'Compare NIRF & national institute ranks across streams.',
      actionText: 'View Ranking Table',
      targetSection: '#rankings-section',
      chips: ['NIRF Engineering', 'NIRF Management', 'NIRF Medical', 'NIRF Law'],
      accent: 'peach',
    },
    {
      key: 'directory',
      title: 'Find Colleges',
      subtitle: 'Filter by city, ownership, fees, placement & cutoffs.',
      actionText: 'Browse All Colleges',
      targetView: 'listing',
      chips: ['Best B.Tech in India', 'Top ROI MBA', 'Govt Medical'],
      accent: 'blue',
    },
    {
      key: 'compare',
      title: 'Compare Colleges',
      subtitle: 'Evaluate fees, packages, cutoffs & reviews side by side.',
      actionText: 'Open Compare Tool',
      actionType: 'compare',
      chips: ['IIT Bombay vs IIT Delhi', 'IIM A vs IIM B', 'NLSIU vs NLU Delhi'],
      accent: 'gold',
    },
    {
      key: 'scholarships',
      title: 'Scholarships & Aid',
      subtitle: 'Discover merit-cum-means waivers, NSP & institute grants.',
      actionText: 'Explore Scholarships',
      targetSection: '#scholarships-section',
      chips: ['100% Tuition Waiver', 'MCM Grants', 'Need-Based Aid'],
      accent: 'mint',
    },
    {
      key: 'predictor',
      title: 'College Predictor',
      subtitle: 'Check eligible colleges by entrance exam, budget & type.',
      actionText: 'Launch Predictor',
      targetSection: '#predictor-section',
      chips: ['JEE Main / Adv', 'NEET UG', 'CAT / XAT', 'CLAT / CUET'],
      accent: 'lavender',
    },
    {
      key: 'apply',
      title: 'Common Apply (CAF)',
      subtitle: 'Single application & counselling across up to 5 colleges.',
      actionText: 'Start Application',
      actionType: 'counselling',
      chips: ['Free Counselling', 'Shortlist Tracking', 'Verified Alerts'],
      accent: 'peach',
    },
  ],

  studyPlaces: [
    { city: 'New Delhi', label: 'Delhi NCR', state: 'Delhi', landmark: 'gate' },
    { city: 'Bengaluru', label: 'Bengaluru', state: 'Karnataka', landmark: 'tech' },
    { city: 'Mumbai', label: 'Mumbai', state: 'Maharashtra', landmark: 'arch' },
    { city: 'Chennai', label: 'Chennai', state: 'Tamil Nadu', landmark: 'dome' },
    { city: 'Hyderabad', label: 'Hyderabad', state: 'Telangana', landmark: 'minar' },
    { city: 'Pune', label: 'Pune', state: 'Maharashtra', landmark: 'fort' },
    { city: 'Varanasi', label: 'Varanasi', state: 'Uttar Pradesh', landmark: 'temple' },
  ],

  exploreCourses: [
    { level: 'Bachelors', mode: 'Full Time', title: 'B.Tech / B.E. Computer Science', duration: '4 Years', avgFees: '₹6L – ₹24L', collegesCount: '4,300+ Colleges', stream: 'Engineering' },
    { level: 'Bachelors', mode: 'Full Time', title: 'MBBS (Bachelor of Medicine)', duration: '5.5 Years', avgFees: '₹7K – ₹70L', collegesCount: '700+ Colleges', stream: 'Medical' },
    { level: 'Bachelors', mode: 'Full Time', title: 'B.A., LL.B. (Hons.) Integrated', duration: '5 Years', avgFees: '₹3L – ₹21L', collegesCount: '950+ Colleges', stream: 'Law' },
    { level: 'Bachelors', mode: 'Full Time', title: 'B.A. / B.Sc (Hons.) via CUET', duration: '3-4 Years', avgFees: '₹18K – ₹1.6L', collegesCount: '6,100+ Colleges', stream: 'Arts & Science' },
    { level: 'Masters', mode: 'Full Time', title: 'MBA / PGDM Management', duration: '2 Years', avgFees: '₹2.2L – ₹30L', collegesCount: '5,200+ Colleges', stream: 'Management' },
    { level: 'Masters', mode: 'Full Time', title: 'M.Tech / MS by Research', duration: '2 Years', avgFees: '₹1.5L – ₹6L', collegesCount: '2,400+ Colleges', stream: 'Engineering' },
    { level: 'Bachelors', mode: 'Online / Hybrid', title: 'IITM BS in Data Science', duration: '3-4 Years', avgFees: '₹3.2L', collegesCount: 'National Program', stream: 'Design' },
    { level: 'Doctorate', mode: 'Full Time', title: 'Ph.D. & Dual-Degree Research', duration: '4-5 Years', avgFees: 'Stipend Funded', collegesCount: '1,100+ Institutes', stream: 'Engineering' },
  ],

  topExams: [
    { name: 'JEE Main', mode: 'Online CBT', colleges: '1,600+ Colleges', date: 'Jan & Apr Sessions', level: 'National UG', stream: 'Engineering' },
    { name: 'JEE Advanced', mode: 'Online CBT', colleges: '23 IITs + IISc', date: 'May 2026', level: 'National UG', stream: 'Engineering' },
    { name: 'CAT', mode: 'Online CBT', colleges: '1,300+ B-Schools', date: 'November', level: 'National PG', stream: 'Management' },
    { name: 'NEET UG', mode: 'Offline Pen-Paper', colleges: '700+ Medical', date: 'May 2026', level: 'National UG', stream: 'Medical' },
    { name: 'CLAT', mode: 'Offline Pen-Paper', colleges: '24+ NLUs', date: 'December', level: 'National Law', stream: 'Law' },
    { name: 'CUET UG', mode: 'Hybrid CBT', colleges: '260+ Universities', date: 'May – June', level: 'Central Univs', stream: 'Arts & Science' },
    { name: 'BITSAT', mode: 'Online CBT', colleges: 'BITS Campuses', date: 'May & June', level: 'Institute UG', stream: 'Engineering' },
    { name: 'XAT', mode: 'Online CBT', colleges: '800+ B-Schools', date: 'January', level: 'National PG', stream: 'Management' },
  ],

  scholarshipsSpotlight: [
    {
      title: 'Central Sector & IIT/NIT Tuition Remission',
      provider: 'Ministry of Education',
      amount: '67% – 100% Tuition Waiver',
      eligibility: 'Annual family income below ₹5 Lakh (full waiver below ₹1 Lakh)',
      tag: 'Merit & Income',
    },
    {
      title: 'IIM Special Need-Based Aid (SNBS)',
      provider: 'IIMs (A / B / C)',
      amount: 'Up to 100% MBA Fee Waiver',
      eligibility: 'Gross family income below ₹8–15 Lakh based on verified assets',
      tag: 'MBA Aid',
    },
    {
      title: 'BITS Merit-cum-Need (MCN) Scholarship',
      provider: 'BITS Pilani',
      amount: '15% – 100% Tuition Waiver',
      eligibility: 'Semester CGPA merit & family income <= ₹15 Lakh',
      tag: 'Private Merit',
    },
    {
      title: 'NLSIU & NLU Financial Aid Grants',
      provider: 'National Law Universities',
      amount: '25% – 100% Tuition + Hostel',
      eligibility: 'Need-based & merit review at admission',
      tag: 'Law Grants',
    },
  ],

  newsAlerts: [
    { category: 'Exam Alerts', title: 'JEE Main & JoSAA Counselling Schedule Overview for 2026–27 Admissions', date: 'Updated Dec 2026', summary: 'Track registration windows, percentile normalization rules, and seat allocation rounds across IITs, NITs, and IIITs.', stream: 'Engineering' },
    { category: 'Admission Alerts', title: 'IIM & Top B-School CAT Shortlist Criteria: Weightages & Cutoffs', date: 'Updated Dec 2026', summary: 'Compare CAT percentile cutoffs, academic diversity weightage, and WAT-PI timelines for IIM Ahmedabad, Bangalore, FMS & XLRI.', stream: 'Management' },
    { category: 'College Alerts', title: 'NEET UG Medical & AFMC / CMC Vellore Counselling Checklist', date: 'Updated Dec 2026', summary: 'All-India Quota (MCC) vs State Quota registration steps, ToELR schedule for AFMC Pune, and tuition fee waivers.', stream: 'Medical' },
    { category: 'Admission Alerts', title: 'CLAT & AILET 2026 Seat Matrix and Need-Based Scholarship Windows', date: 'Updated Dec 2026', summary: 'Compare NLSIU Bengaluru, NLU Delhi, and state NLU opening/closing ranks plus endowment aid deadlines.', stream: 'Law' },
    { category: 'Exam Alerts', title: 'CUET UG Central University Admission Guide (DU CSAS & BHU)', date: 'Updated Dec 2026', summary: 'Subject mapping rules, score cutoffs for St. Stephen\'s College & BHU, and hostel application guidelines.', stream: 'Arts & Science' },
  ],

  studyAbroad: [
    { country: 'United States', code: 'US', colleges: '1,100+ Universities', avgCost: '₹28L – ₹55L / yr', exams: 'SAT / GRE / TOEFL / IELTS', guides: ['MS in CS & AI', 'STEM OPT Work Visa', 'Merit Assistantships'] },
    { country: 'United Kingdom', code: 'UK', colleges: '210+ Universities', avgCost: '₹18L – ₹38L / yr', exams: 'IELTS / GMAT / LNAT', guides: ['1-Year Masters Track', 'Graduate Route Visa', 'Chevening & GREAT Grants'] },
    { country: 'Germany', code: 'DE', colleges: '140+ Public Univs', avgCost: '₹0 – ₹3L Tuition / yr', exams: 'IELTS / TestDaF / APS', guides: ['Zero-Tuition Public Univs', 'Blocked Account Guide', '18-Month Job Seeker Visa'] },
    { country: 'Canada', code: 'CA', colleges: '190+ Colleges & Univs', avgCost: '₹14L – ₹30L / yr', exams: 'IELTS / GMAT / GRE', guides: ['Co-op Work Programs', 'PGWP Eligibility', 'Provincial Scholarships'] },
  ],

  trendingSearches: [
    { label: 'IIT Bombay', query: 'IIT Bombay' },
    { label: 'IIM Ahmedabad', query: 'IIM Ahmedabad' },
    { label: 'AIIMS New Delhi', query: 'AIIMS' },
    { label: 'BITS Pilani', query: 'BITS Pilani' },
    { label: 'NLSIU Bengaluru', query: 'NLSIU' },
    { label: 'FMS Delhi MBA', query: 'FMS' },
    { label: 'Delhi Colleges', query: 'Delhi' },
    { label: 'JEE Main Colleges', query: 'JEE Main' },
  ],

  heroSlides: [
    {
      title: 'Find Over 25,000+ Courses, Colleges & Scholarships',
      caption: 'IIT Bombay • Powai Campus, Mumbai',
      gradient: 'linear-gradient(125deg, #10192e 0%, #1c2d4f 45%, #2b1f14 100%)',
    },
    {
      title: 'Compare Verified Fees, Cutoffs & Campus Placements',
      caption: 'IIM Ahmedabad • Heritage Campus, Gujarat',
      gradient: 'linear-gradient(125deg, #1b2234 0%, #2c1e1c 50%, #152536 100%)',
    },
    {
      title: 'Apply Once with Admission Scholar Common Application',
      caption: 'AIIMS & DU North Campus • New Delhi',
      gradient: 'linear-gradient(125deg, #0f1d2c 0%, #183242 50%, #242117 100%)',
    },
  ],
};
