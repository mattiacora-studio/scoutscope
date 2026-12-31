/*
  Scoutscope site settings. This is the only file you need to edit to go live.
  Everything in here is public by design (it ships to the browser), so only put
  the Supabase PUBLISHABLE key here. Never paste any secret key.
*/
window.SCOUTSCOPE = {
  siteName: "Scoutscope",
  instagramHandle: "scoutscopefc",
  instagramUrl: "https://www.instagram.com/scoutscopefc/",

  // Optional. Leave empty to hide email and use Instagram DMs only.
  contactEmail: "info@scoutscopefc.com",

  // Supabase: Project Settings > API. Use the project URL and the publishable key
  // (starts with sb_publishable_) or the legacy anon key.
  supabaseUrl: "https://milfsftibzpazzqwmroc.supabase.co",
  supabaseKey: "sb_publishable_KV50HVG-7GP-Qk2WEokfQg_23eVq5Da",
  // Leave empty to use the project storage host (https://<project ref>.storage.supabase.co).
  storageUrl: "",
  bucket: "footage",

  // Stripe Payment Link for the $99 video (starts with https://buy.stripe.com/).
  stripePaymentLink: "https://buy.stripe.com/28E9AVbdH1ZV3UhcCm57W00",
  // Training package: the $499 launch price ends at midnight Eastern after January 31, 2027, then it is $599.
  // plan.js picks the price and the Stripe Payment Link by date. index.html and training.html carry the same moment.
  trainingLaunchEnds: "2027-02-01T05:00:00Z",
  trainingPaymentLink: "https://buy.stripe.com/fZu7sN95zfQL1M9cCm57W01",
  trainingPaymentLinkRegular: "https://buy.stripe.com/fZu5kFftXgUP62p31M57W03",
  // The page where families book their call.
  bookingLink: "https://calendar.app.google/c9356Pn8budredZK6",

  // Upload limits. maxFileGB must be at or below the Storage global file size limit in Supabase.
  maxFileGB: 0.025,
  maxFiles: 6,
  maxCoverMB: 25,

  // Sample videos shown on the home page. Leave empty to show an Instagram card instead.
  // Each sample: { title, short (list label), meta (caption), full (optional YouTube link to the whole tape), type: "youtube" | "vimeo" | "mp4", id, poster }
  //   youtube: id is the part after v=   (https://www.youtube.com/watch?v=ID)
  //   vimeo:   id is the number in the URL
  //   mp4:     id is a file path like "assets/samples/ethan.mp4"
  //   poster:  optional image path like "assets/samples/ethan.jpg" (keep it on this site)
  // star: true shows the player in the big pair above the picker (the card itself is in index.html).
  // Only add a player's name and video with their family's OK.
  samples: [
    { title: "Kylie Nadaner", star: true, short: "Center back / Left back", meta: "Orlando Pride", type: "mp4", id: "assets/samples/kylie-nadaner.mp4", poster: "assets/samples/kylie-nadaner.jpg", full: "tapes#kylie-nadaner" },
    { title: "Erika Zschuppe", star: true, short: "Forward / Midfielder", meta: "Florida Gulf Coast University", type: "mp4", id: "assets/samples/erika-zschuppe.mp4", poster: "assets/samples/erika-zschuppe.jpg", full: "" },
    { title: "Josh Gillette", short: "Latest work: Fullback / Forward", meta: "Class of 2027", type: "mp4", id: "assets/samples/josh-gillette.mp4", poster: "assets/samples/josh-gillette.jpg", full: "tapes#josh-gillette" },
    { title: "Glenn Gallacher", short: "Central / Defensive mid", meta: "", type: "mp4", id: "assets/samples/glenn-gallacher.mp4", poster: "assets/samples/glenn-gallacher.jpg", full: "tapes#glenn-gallacher" },
    { title: "Domenic Bellissimo", short: "English and Italian cuts", meta: "", type: "mp4", id: "assets/samples/domenic-bellissimo.mp4", poster: "assets/samples/domenic-bellissimo.jpg", full: "tapes#domenic-bellissimo" },
    { title: "August Arias", short: "Striker / Winger / CAM", meta: "", type: "mp4", id: "assets/samples/august-arias.mp4", poster: "assets/samples/august-arias.jpg", full: "tapes#august-arias" },
    { title: "Sacha Serog", short: "Right back", meta: "", type: "mp4", id: "assets/samples/sacha-serog.mp4", poster: "assets/samples/sacha-serog.jpg", full: "tapes#sacha-serog" },
    { title: "Ethan Patel", short: "Right back / Left back", meta: "Class of 2026", type: "mp4", id: "assets/samples/ethan-patel.mp4", poster: "assets/samples/ethan-patel.jpg", full: "tapes#ethan-patel" },
    { title: "Bailey Stringer", short: "Striker", meta: "", type: "mp4", id: "assets/samples/bailey-stringer.mp4", poster: "assets/samples/bailey-stringer.jpg", full: "tapes#bailey-stringer" },
    { title: "Filip Kiritsis", short: "Midfielder / Winger", meta: "", type: "mp4", id: "assets/samples/filip-kiritsis.mp4", poster: "assets/samples/filip-kiritsis.jpg", full: "tapes#filip-kiritsis" },
  ],
};
