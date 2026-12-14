import { config } from "dotenv";
config({path:[".env.local",".env"],quiet:true});
async function main() {
  const {db}=await import("../lib/db");
  try {
    const {sweepBannerUploads}=await import("../lib/banner-uploads");
    await sweepBannerUploads();
    const pending=await db.mediaCleanup.count();
    console.log("Cleanup batch completed. Pending provider deletions:",pending);
    if(pending) process.exitCode=1;
  } finally {await db.$disconnect();}
}
main().catch(()=>{console.error("Banner cleanup could not complete.");process.exitCode=1;});
