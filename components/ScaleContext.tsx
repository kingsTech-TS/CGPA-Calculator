"use client";

import { createContext, useContext } from "react";
import { getScale, type GradingScale } from "@/lib/grades";

/** The grading scale the workspace uses. Provided by Calculator; defaults to the 5.0 scale. */
export const ScaleContext = createContext<GradingScale>(getScale());

export const useScale = () => useContext(ScaleContext);
