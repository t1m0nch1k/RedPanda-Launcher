import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import type {NextConfig} from "next";
const config:NextConfig={
 turbopack:{root:process.cwd()},
 env:{NEXT_PUBLIC_APP_VERSION:readFileSync(resolve(process.cwd(),"..","VERSION"),"utf8").trim()}
};
export default config;
