import { Instrument_Serif, Manrope } from "next/font/google";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

/** For the class of <html>: makes both fonts available to `globals.css`. */
export const fontVariables = `${manrope.variable} ${instrumentSerif.variable}`;
