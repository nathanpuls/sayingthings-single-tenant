const DEMO_HOSTS = ['https://sayingthings.s3.us-east-1.amazonaws.com/vo-audio/', 'https://s3.us-east-1.amazonaws.com/sayingthings/vo-audio/', 'https://sayingthings.s3.amazonaws.com/vo-audio/'];
const DEMO_KEY = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}_[\w .-]{1,180}$/i;

export async function onRequestGet({ request }) {
    const params = new URL(request.url).searchParams;
    const key = params.get('key') || '';
    if (!DEMO_KEY.test(key)) return new Response('Demo not found.', { status: 404 });

    const name = (params.get('name') || '').replace(/[^a-z0-9 -]/gi, '').trim().replace(/ +/g, '-').slice(0, 60) || 'Voice-Over';
    let source;
    const upstream = [];
    for (const host of DEMO_HOSTS) {
        try {
            const result = await fetch(host + encodeURIComponent(key), { redirect: 'manual' });
            if (result.ok && result.body) {
                source = result;
                break;
            }
            upstream.push(result.status);
        } catch {
            upstream.push('network');
        }
    }
    if (!source) {
        return new Response('Demo unavailable.', {
            status: upstream.every(code => code === 404) ? 404 : 502,
            headers: { 'X-Demo-Source-Status': upstream.join(',') }
        });
    }

    const formats = {
        mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac',
        ogg: 'audio/ogg', flac: 'audio/flac', aiff: 'audio/aiff'
    };
    const extension = key.match(/(mp3|wav|m4a|aac|ogg|flac|aiff)$/i)?.[1].toLowerCase() || 'mp3';
    return new Response(source.body, { headers: {
        'Content-Type': formats[extension],
        'Content-Disposition': `attachment; filename="Nathan-Puls-${name}-Demo.${extension}"`,
        'X-Content-Type-Options': 'nosniff'
    }});
}
