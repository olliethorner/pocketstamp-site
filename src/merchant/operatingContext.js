import { createContext, useContext } from "react";
export const MerchantOperatingContext = createContext({ timezone: "Europe/London", country: "GB" });
export const useMerchantOperatingContext = () => useContext(MerchantOperatingContext);
