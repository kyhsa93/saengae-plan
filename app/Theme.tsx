"use client";
import { createTheme, MantineProvider } from "@mantine/core";
const theme = createTheme({
  primaryColor: "jade",
  primaryShade: 7,
  defaultRadius: "md",
  fontFamily:
    'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif',
  colors: {
    jade: [
      "#edf9f5",
      "#d7f2e9",
      "#afe5d6",
      "#80d5bf",
      "#53c2a9",
      "#2caf94",
      "#12957d",
      "#087b67",
      "#076854",
      "#065143",
    ],
  },
});
export function Theme({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider theme={theme} forceColorScheme="light">
      {children}
    </MantineProvider>
  );
}
