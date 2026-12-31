"use client";
import { useEffect } from "react";
import { mountSimulator } from "./simulator";
export default function Runtime() {
  useEffect(mountSimulator, []);
  return null;
}
