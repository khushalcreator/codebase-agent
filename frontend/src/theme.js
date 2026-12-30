import { createTheme } from "@mui/material/styles";

const lightPalette = {
  mode: "light",
  primary: {
    main: "#3D5AFE",
    light: "#E0E7FF",
    dark: "#1E3A8A",
    contrastText: "#FFFFFF",
  },
  secondary: {
    main: "#4F5D75",
    light: "#E8ECF4",
    dark: "#2D3748",
    contrastText: "#FFFFFF",
  },
  success: {
    main: "#146C43",
    light: "#D1F2E1",
  },
  warning: {
    main: "#9A6700",
    light: "#FFF1C2",
  },
  error: {
    main: "#B3261E",
    light: "#FCE8E6",
  },
  background: {
    default: "#F4F6FB",
    paper: "#FFFFFF",
  },
  divider: "#E2E6F0",
  text: {
    primary: "#181C26",
    secondary: "#525A6D",
  },
  surfaceTones: {
    containerLow: "#F8F9FD",
    container: "#EEF1F8",
    containerHigh: "#E5E9F4",
    codeBg: "#F1F4FA",
  },
};

const darkPalette = {
  mode: "dark",
  primary: {
    main: "#90A8FF",
    light: "#222E5B",
    dark: "#C7D2FE",
    contrastText: "#0B1330",
  },
  secondary: {
    main: "#A6B3CC",
    light: "#252B3B",
    dark: "#D2DBEB",
    contrastText: "#111622",
  },
  success: {
    main: "#6DD5A2",
    light: "#163829",
  },
  warning: {
    main: "#F5C26B",
    light: "#3B2D14",
  },
  error: {
    main: "#F2B8B5",
    light: "#441A18",
  },
  background: {
    default: "#0F121A",
    paper: "#161B26",
  },
  divider: "#283042",
  text: {
    primary: "#E6E9F2",
    secondary: "#9BA5BD",
  },
  surfaceTones: {
    containerLow: "#131722",
    container: "#1B2130",
    containerHigh: "#22293B",
    codeBg: "#0D1119",
  },
};

export function buildTheme(mode) {
  const palette = mode === "dark" ? darkPalette : lightPalette;

  return createTheme({
    palette,
    shape: {
      borderRadius: 16,
    },
    typography: {
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      h6: {
        fontWeight: 600,
        letterSpacing: "-0.015em",
      },
      subtitle1: {
        fontWeight: 600,
        letterSpacing: "-0.01em",
      },
      subtitle2: {
        fontWeight: 600,
      },
      button: {
        textTransform: "none",
        fontWeight: 600,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: palette.background.default,
            color: palette.text.primary,
          },
          code: {
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
          },
          pre: {
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            paddingLeft: 18,
            paddingRight: 18,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            fontWeight: 500,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 14,
          },
        },
      },
    },
  });
}
