import { createContext, useContext } from "react";

export const LANGUAGES = ["en", "af"];

export const TEXT = {
  en: {
    language: "en",
    home: {
      tab: "Home",
      married: (date) => `Married on ${date}`,
      welcomeBefore:
        "Two families, one love and a day to thank God for. Walk with us as Simonè and Adriaan begin their life together.",
      welcomeAfter:
        "Two families, one love and a day we will always thank God for. Come and remember it with Simonè and Adriaan.",
      versesLabel: "Bible passages",
      verses: [
        {
          words:
            "“Love is patient and is kind … bears all things, believes all things, hopes all things, endures all things. Love never fails.”",
          source: "1 Corinthians 13:4, 7–8",
        },
        {
          words:
            "“Two are better than one, because they have a good reward for their labor … and a threefold cord is not quickly broken.”",
          source: "Ecclesiastes 4:9, 12",
        },
        {
          words: "“Above all these things, walk in love, which is the bond of perfection.”",
          source: "Colossians 3:14",
        },
        {
          words: "“What therefore God has joined together, let no man separate.”",
          source: "Mark 10:9",
        },
        {
          words: "“… but as for me and my house, we will serve the LORD.”",
          source: "Joshua 24:15",
        },
      ],
      story: "Their story",
      celebrations: {
        wedding: {
          titleBefore: "The big day is almost here",
          titleAfter: "Let's remember the big day",
          before:
            "Soon they say “I do”. Afterwards, this is where we will find it all again: the vows, the laughter, the happy tears and the dancing.",
          after:
            "The vows, the laughter, the happy tears and the dancing. Come and see the day again through the eyes of the people who love them.",
        },
        "kitchen-tea": {
          titleBefore: "The kitchen tea and bachelors are coming",
          titleAfter: "Let's relive the kitchen tea and bachelors",
          before: "Good friends, good advice and plenty of laughs before the big day.",
          after:
            "The games, the good advice and the stories we probably should not repeat. Come and laugh about it all over again.",
        },
      },
      thanksTitle: "Thank you",
      thanks:
        "Thank you for celebrating these special moments with Simonè and Adriaan. Every photo you share becomes a memory they can keep forever.",
      seePhotos: "See the photos",
    },
    editor: {
      open: "Edit home screen",
      done: "Done",
      saving: "Saving…",
      saved: "Saved.",
      failed: "That did not work. Please try again.",
      add: "Add photo",
      remove: "Remove",
      confirmRemove: "Remove this photo from the home screen?",
      earlier: "Move earlier",
      later: "Move later",
      captionEnglish: "Words in English",
      captionAfrikaans: "Words in Afrikaans",
      saveWords: "Save words",
      slots: {
        cover: {
          title: "Main photo",
          hint: "The big photo at the top of the home page. Choose one with their faces near the middle, because phones cut off the sides and computers cut off the top and bottom.",
        },
        story: { title: "Their story", hint: "Up to 8 photos, each with a short line of text." },
      },
    },
    events: {
      wedding: {
        tab: "Wedding",
        title: "The Wedding",
        welcome:
          "The photographer captured the big moments. You captured the hugs, the laughter and everything in between. Please share your photos here.",
      },
      "kitchen-tea": {
        tab: "Kitchen Tea / Bachelors",
        title: "Kitchen Tea & Bachelors",
        welcome: "Were you there? Share your photos so that this day is remembered too.",
      },
    },
    countdown: (days) => (days === 1 ? "1 day to go" : `${days} days to go`),
    today: "Today is the day!",
    addPhotos: "Add your photos",
    photos: "Photos",
    refresh: "Refresh",
    loading: "Loading…",
    loadMore: "Show more",
    empty: "No photos yet. Be the first to add one!",
    loadError: "Could not load the photos. Check your signal and try again.",
    tryAgain: "Try again",
    photoAt: (time) => `Photo taken at ${time}`,
    open: (time) => `Open photo taken at ${time}`,
    close: "Close",
    previous: "Previous photo",
    next: "Next photo",
    select: "Select",
    selectAll: "Select all",
    cancel: "Cancel",
    selected: (count) => `${count} selected`,
    download: "Download",
    downloadLimit: (max) => `You can download up to ${max} photos at a time.`,
    downloadTooLarge:
      "These photos are too large to download together. Please select fewer at a time.",
    preparing: (done, total) => `Getting ${done} of ${total}…`,
    savePhotos: "Save now",
    downloadFailed: "Failed. Try again",
    storage: {
      used: (used, free) => `Storage: ${used.toFixed(2)} GB of the free ${free} GB used`,
      near: "The free storage is almost full. Uploads will keep working, but above 10 GB Cloudflare charges about $0.02 per GB per month.",
      over: "The free storage is full. Uploads still work, but Cloudflare now charges about $0.02 per GB per month for the extra space.",
    },
    admin: {
      homePhotos: "Home page (rotating photos)",
      logInAgain: "Please log in as admin again at the bottom of the page.",
      open: "Admin",
      title: "Admin login",
      code: "Admin code",
      logIn: "Log in",
      logOut: "Log out",
      badCode: "That code is not right.",
      tooMany: "Too many tries. Wait a minute and try again.",
      failed: "Could not log in. Try again later.",
      remove: "Remove",
      restore: "Put back",
      deleteForever: "Delete forever",
      confirmDelete: (count) =>
        count === 1
          ? "Delete this photo forever? This cannot be undone."
          : `Delete these ${count} photos forever? This cannot be undone.`,
      showRemoved: "Removed photos",
      showPhotos: "Back to all photos",
      noneRemoved: "No removed photos.",
      actionFailed: "That did not work. Please try again.",
    },
    install: {
      button: "Install app",
      title: "Put this on your iPhone or iPad",
      appleSteps: [
        "Tap the Share button (a square with an arrow pointing up). It may be behind the ••• button.",
        "Scroll down and tap “Add to Home Screen”.",
        "Tap “Add”. The app is now between your other apps.",
      ],
    },
    back: "Back to the photos",
    whichEvent: "Which day are the photos from?",
    choosePhotos: "Choose photos",
    fullSize:
      "For the best quality, choose the photos straight from your phone. Photos that were sent on WhatsApp are smaller.",
    upload: (count) => (count === 1 ? "Upload 1 photo" : `Upload ${count} photos`),
    progress: (done, total) => `${done} of ${total} uploaded`,
    keepOpen: "Please keep this page open until it is done.",
    uploaded: {
      title: (count) =>
        count === 1 ? "Your photo is uploaded!" : `All ${count} photos are uploaded!`,
      next: "Thank you! Taking you to the photos…",
      addMore: "Add more photos",
    },
    someFailed: (count) =>
      count === 1 ? "1 photo did not upload." : `${count} photos did not upload.`,
    retry: "Try those again",
    status: {
      waiting: "Waiting",
      working: "Uploading…",
      done: "Done",
      failed: "Failed",
      unreadable: "This photo cannot be read",
    },
    remove: "Remove",
    later: "Weak signal? You can also upload later from home with the same link.",
  },
  af: {
    language: "af",
    home: {
      tab: "Tuis",
      married: (date) => `Getroud op ${date}`,
      welcomeBefore:
        "Twee families, een liefde en 'n dag om God voor te dank. Stap saam met ons terwyl Simonè en Adriaan hul lewe saam begin.",
      welcomeAfter:
        "Twee families, een liefde en 'n dag waarvoor ons God altyd sal dank. Kom onthou dit saam met Simonè en Adriaan.",
      versesLabel: "Bybelverse",
      verses: [
        {
          words:
            "“Die liefde is lankmoedig en vriendelik … Dit bedek alles, glo alles, hoop alles, verdra alles. Die liefde vergaan nimmermeer …”",
          source: "1 Korintiërs 13:4, 7–8",
        },
        {
          words:
            "“Twee is beter as een, want hulle het 'n goeie beloning vir hulle moeitevolle arbeid … en 'n driedubbele lyn word nie gou verbreek nie.”",
          source: "Prediker 4:9, 12",
        },
        {
          words:
            "“En beklee julle bo dit alles met die liefde wat die band van die volmaaktheid is.”",
          source: "Kolossense 3:14",
        },
        {
          words: "“Wat God dan saamgevoeg het, mag geen mens skei nie.”",
          source: "Markus 10:9",
        },
        {
          words: "“… maar ek en my huis, ons sal die HERE dien.”",
          source: "Josua 24:15",
        },
      ],
      story: "Hul storie",
      celebrations: {
        wedding: {
          titleBefore: "Die groot dag is amper hier",
          titleAfter: "Kom ons onthou die groot dag",
          before:
            "Binnekort sê hulle “ja”. Daarna sal ons alles weer hier kry: die beloftes, die gelag, die trane van blydskap en die dans.",
          after:
            "Die beloftes, die gelag, die trane van blydskap en die dans. Kom kyk weer na die dag deur die oë van die mense wat vir hulle lief is.",
        },
        "kitchen-tea": {
          titleBefore: "Die kombuistee en bachelors kom nader",
          titleAfter: "Kom ons herleef die kombuistee en bachelors",
          before: "Goeie vriende, goeie raad en baie gelag voor die groot dag.",
          after:
            "Die speletjies, die goeie raad en die stories wat ons seker nie moet oorvertel nie. Kom lag weer van voor af daaroor.",
        },
      },
      thanksTitle: "Dankie",
      thanks:
        "Dankie dat julle hierdie spesiale oomblikke saam met Simonè en Adriaan vier. Elke foto wat julle deel, word 'n herinnering wat hulle vir altyd kan bewaar.",
      seePhotos: "Sien die foto's",
    },
    editor: {
      open: "Verander tuisblad",
      done: "Klaar",
      saving: "Stoor tans…",
      saved: "Gestoor.",
      failed: "Dit het nie gewerk nie. Probeer asseblief weer.",
      add: "Voeg foto by",
      remove: "Verwyder",
      confirmRemove: "Verwyder hierdie foto van die tuisblad?",
      earlier: "Skuif vorentoe",
      later: "Skuif agtertoe",
      captionEnglish: "Woorde in Engels",
      captionAfrikaans: "Woorde in Afrikaans",
      saveWords: "Stoor woorde",
      slots: {
        cover: {
          title: "Hooffoto",
          hint: "Die groot foto heel bo op die tuisblad. Kies een met hul gesigte naby die middel, want fone sny die kante af en rekenaars die bokant en onderkant.",
        },
        story: { title: "Hul storie", hint: "Tot 8 foto's, elk met 'n kort sinnetjie." },
      },
    },
    events: {
      wedding: {
        tab: "Troue",
        title: "Die Troue",
        welcome:
          "Die fotograaf het die groot oomblikke vasgevang. Julle het die drukkies, die gelag en alles tussenin afgeneem. Deel asseblief julle foto's hier.",
      },
      "kitchen-tea": {
        tab: "Kombuistee / Bachelors",
        title: "Kombuistee & Bachelors",
        welcome: "Was jy daar? Deel jou foto's sodat hierdie dag ook onthou word.",
      },
    },
    countdown: (days) => (days === 1 ? "Nog 1 dag" : `Nog ${days} dae`),
    today: "Vandag is die dag!",
    addPhotos: "Voeg jou foto's by",
    photos: "Foto's",
    refresh: "Verfris",
    loading: "Laai tans…",
    loadMore: "Wys meer",
    empty: "Nog geen foto's nie. Wees die eerste een!",
    loadError: "Kon nie die foto's laai nie. Kyk of jy sein het en probeer weer.",
    tryAgain: "Probeer weer",
    photoAt: (time) => `Foto geneem om ${time}`,
    open: (time) => `Maak foto van ${time} oop`,
    close: "Maak toe",
    previous: "Vorige foto",
    next: "Volgende foto",
    select: "Kies",
    selectAll: "Kies almal",
    cancel: "Kanselleer",
    selected: (count) => `${count} gekies`,
    download: "Laai af",
    downloadLimit: (max) => `Jy kan tot ${max} foto's op 'n slag aflaai.`,
    downloadTooLarge:
      "Hierdie foto's is te groot om saam af te laai. Kies asseblief minder op 'n slag.",
    preparing: (done, total) => `Kry ${done} van ${total}…`,
    savePhotos: "Stoor nou",
    downloadFailed: "Het misluk. Probeer weer",
    storage: {
      used: (used, free) =>
        `Stoorplek: ${used.toFixed(2).replace(".", ",")} GB van die gratis ${free} GB gebruik`,
      near: "Die gratis stoorplek is amper vol. Oplaai sal aanhou werk, maar bo 10 GB vra Cloudflare omtrent $0,02 per GB per maand.",
      over: "Die gratis stoorplek is vol. Oplaai werk nog, maar Cloudflare vra nou omtrent $0,02 per GB per maand vir die ekstra plek.",
    },
    admin: {
      homePhotos: "Tuisblad (wisselende foto's)",
      logInAgain: "Meld asseblief weer onder aan die bladsy as admin aan.",
      open: "Admin",
      title: "Admin-aanmelding",
      code: "Admin-kode",
      logIn: "Meld aan",
      logOut: "Meld af",
      badCode: "Daardie kode is nie reg nie.",
      tooMany: "Te veel pogings. Wag 'n minuut en probeer weer.",
      failed: "Kon nie aanmeld nie. Probeer later weer.",
      remove: "Verwyder",
      restore: "Sit terug",
      deleteForever: "Vee permanent uit",
      confirmDelete: (count) =>
        count === 1
          ? "Vee hierdie foto permanent uit? Dit kan nie ongedaan gemaak word nie."
          : `Vee hierdie ${count} foto's permanent uit? Dit kan nie ongedaan gemaak word nie.`,
      showRemoved: "Verwyderde foto's",
      showPhotos: "Terug na al die foto's",
      noneRemoved: "Geen verwyderde foto's nie.",
      actionFailed: "Dit het nie gewerk nie. Probeer asseblief weer.",
    },
    install: {
      button: "Installeer app",
      title: "Sit dit op jou iPhone of iPad",
      appleSteps: [
        "Tik op die deel-knoppie (“Share”, 'n vierkant met 'n pyl na bo). Dit kan agter die •••-knoppie wees.",
        "Rol af en tik op “Add to Home Screen”.",
        "Tik op “Add”. Die app is nou tussen jou ander apps.",
      ],
    },
    back: "Terug na die foto's",
    whichEvent: "Van watter dag is die foto's?",
    choosePhotos: "Kies foto's",
    fullSize:
      "Vir die beste gehalte, kies die foto's direk van jou foon af. Foto's wat op WhatsApp gestuur is, is kleiner.",
    upload: (count) => (count === 1 ? "Laai 1 foto op" : `Laai ${count} foto's op`),
    progress: (done, total) => `${done} van ${total} opgelaai`,
    keepOpen: "Hou asseblief hierdie bladsy oop totdat dit klaar is.",
    uploaded: {
      title: (count) => (count === 1 ? "Jou foto is opgelaai!" : `Al ${count} foto's is opgelaai!`),
      next: "Dankie! Ons neem jou nou na die foto's…",
      addMore: "Voeg nog foto's by",
    },
    someFailed: (count) =>
      count === 1 ? "1 foto het nie opgelaai nie." : `${count} foto's het nie opgelaai nie.`,
    retry: "Probeer daardie weer",
    status: {
      waiting: "Wag",
      working: "Laai tans op…",
      done: "Klaar",
      failed: "Het misluk",
      unreadable: "Hierdie foto kan nie gelees word nie",
    },
    remove: "Verwyder",
    later: "Swak sein? Jy kan ook later van die huis af met dieselfde skakel oplaai.",
  },
};

export const TextContext = createContext(TEXT.en);
export const useText = () => useContext(TextContext);
