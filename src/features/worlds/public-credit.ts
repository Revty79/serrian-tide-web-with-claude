/** Refuses a credit that would show a private path or address to other people. */
export function publicExportCredit(value:string){
 if(/(?:^|\s|["(])\/(?!\/)[^\s]+/.test(value))throw Error("An artwork credit contains an internal path. Exclude uploaded artwork or correct that credit.");
 if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)||/(?:^|\s|["(])[a-z]:[\\/]|\\\\|file:\/\//i.test(value))throw Error("An artwork credit contains an internal path. Exclude uploaded artwork and correct that credit before sharing it.");
 for(const match of value.matchAll(/https?:\/\/[^\s]+/gi)){let url:URL;try{url=new URL(match[0]);}catch{throw Error("An artwork source credit is malformed. Correct it before including that image.");}const host=url.hostname.toLowerCase();if(url.username||url.password||url.search||url.hash||host==="localhost"||!host.includes(".")||[".local",".localhost",".internal",".lan",".home",".invalid",".test"].some(s=>host.endsWith(s))||host.includes(":")||/^(127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|198\.(18|19)\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))throw Error("An artwork credit contains a private or credential-bearing URL. Exclude uploaded artwork or correct its source credit before sharing it.");}
 return value;
}
