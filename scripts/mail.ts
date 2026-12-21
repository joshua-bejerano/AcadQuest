import assert from "node:assert/strict";

// Capture provider requests in this test process. No test addresses leave the machine.
export function captureMail(){
  const send=globalThis.fetch;
  process.env.RESEND_API_KEY="test-only";
  process.env.EMAIL_FROM="AcadQuest <no-reply@example.org>";
  delete process.env.EMAIL_VERIFICATION_URL;
  const links=new Map<string,URL>();
  let fail=false;
  globalThis.fetch=async(url,options)=>{
    if(String(url)!=="https://api.resend.com/emails")return send(url,options);
    if(fail)return new Response(null,{status:503});
    assert.equal((options?.headers as Record<string,string>).Authorization,"Bearer test-only");
    const body=JSON.parse(String(options?.body));
    const match=body.html.match(/href="([^"]+)"[^>]*>Verify Email Address<\/a>/);
    assert(match && body.text.includes(match[1]));
    const link=new URL(match[1]);
    assert.equal(link.pathname,"/verify-email");
    assert.match(link.hash,/^#[a-f0-9]{64}$/);
    assert(!link.search);
    links.set(body.to[0],link);
    return Response.json({id:"captured"});
  };
  return {link:(email:string)=>links.get(email)!,fail:(value:boolean)=>{fail=value;}};
}
