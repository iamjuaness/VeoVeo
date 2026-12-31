import { useNavigate } from "react-router-dom";

/** Go to the previous page. Use the fallback route when there is no history. */
export function useGoBack(fallback: string) {
  const navigate = useNavigate();
  // React Router stores the position in history.state.idx
  return () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback));
}
