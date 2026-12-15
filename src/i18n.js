import { createContext, useContext } from "react";

export const LANGUAGES = ["en", "af"];

export const TEXT = {
  en: {
    events: {
      wedding: {
        tab: "Wedding",
        title: "Simonè & Adriaan",
        date: "18 December 2026",
        welcome:
          "There is no official photographer, so your photos tell the story of the day. Please share them here.",
      },
      "kitchen-tea": {
        tab: "Kitchen Tea / Bachelors",
        title: "Kitchen Tea & Bachelors",
        date: "13 December 2026",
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
    photoBy: (name) => `Photo by ${name}`,
    back: "Back to the photos",
    yourName: "Your name",
    whichEvent: "Which day are the photos from?",
    uploadCode: "Upload code",
    badCode: "That upload code is not right. Check it and try again.",
    choosePhotos: "Choose photos",
    upload: (count) => (count === 1 ? "Upload 1 photo" : `Upload ${count} photos`),
    progress: (done, total) => `${done} of ${total} uploaded`,
    keepOpen: "Please keep this page open until it is done.",
    allDone: "Thank you! Your photos have been added.",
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
    events: {
      wedding: {
        tab: "Troue",
        title: "Simonè & Adriaan",
        date: "18 Desember 2026",
        welcome:
          "Daar is nie 'n amptelike fotograaf nie, so julle foto's vertel die storie van die dag. Deel dit asseblief hier.",
      },
      "kitchen-tea": {
        tab: "Kombuistee / Bachelors",
        title: "Kombuistee & Bachelors",
        date: "13 Desember 2026",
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
    photoBy: (name) => `Foto deur ${name}`,
    back: "Terug na die foto's",
    yourName: "Jou naam",
    whichEvent: "Van watter dag is die foto's?",
    uploadCode: "Oplaaikode",
    badCode: "Daardie oplaaikode is nie reg nie. Maak seker en probeer weer.",
    choosePhotos: "Kies foto's",
    upload: (count) => (count === 1 ? "Laai 1 foto op" : `Laai ${count} foto's op`),
    progress: (done, total) => `${done} van ${total} opgelaai`,
    keepOpen: "Hou asseblief hierdie bladsy oop totdat dit klaar is.",
    allDone: "Dankie! Jou foto's is bygevoeg.",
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
