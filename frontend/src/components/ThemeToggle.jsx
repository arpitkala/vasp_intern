import { useTheme } from "../context/ThemeContext.jsx";

export default function ThemeToggle({ className = "" }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button type="button" className={`theme-toggle ${className}`} onClick={toggleTheme} title="Toggle light/dark theme">
      {theme === "dark" ? "\u2600\ufe0f Light" : "\ud83c\udf19 Dark"}
    </button>
  );
}
