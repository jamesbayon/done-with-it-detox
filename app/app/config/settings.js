import Constants from "expo-constants";

const settings = {
	// IPv4 Address (ipconfig):port
	dev: {
		apiUrl: "http://192.168.11.8:9000/api",
	},
	staging: {
		apiUrl: "http://192.168.11.8:9000/api",
	},
	prod: {
		apiUrl: "http://192.168.11.8:9000/api",
	},
};

const getCurrentSettings = () => {
	if (__DEV__) return settings.dev;
	if (Constants.manifest.releaseChannel === "staging")
		return settings.staging;
	return settings.prod;
};

export default getCurrentSettings();
