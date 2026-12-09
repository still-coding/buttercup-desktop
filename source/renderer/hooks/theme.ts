import * as React from "react";
import { getThemeType, onThemeChanged } from "../library/theme";
import { Theme } from "../types";

const { useEffect, useState } = React;

export function useTheme(): Theme {
    const [theme, setTheme] = useState<Theme>(getThemeType());
    useEffect(() => onThemeChanged(() => setTheme(getThemeType())), []);
    return theme;
}
