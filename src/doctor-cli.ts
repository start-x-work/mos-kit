#!/usr/bin/env node
import { doctorFailed, runDoctor } from "./doctor";

runDoctor({ live: process.argv.includes("--live") })
  .then((report) => {
    console.log(JSON.stringify(report));
    if (doctorFailed(report)) process.exit(1);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "doctor failed";
    console.error(message);
    process.exit(1);
  });
