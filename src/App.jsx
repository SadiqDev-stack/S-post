import {
    useState,
    useReducer,
    useEffect,
    useLayoutEffect,
    useContext,
    createContext,
    useRef
} from "react";

import axios from "axios";

const appName = "S'Post ";
const API_BASE_URL = "https://s-post-server.vercel.app/api";

const endpoints = {
    makePost: `${API_BASE_URL}/post/make`,
    likePost: `${API_BASE_URL}/post/like`,
    loadPost: `${API_BASE_URL}/post/load`,
    homePage: API_BASE_URL.replace("api", ""),
    copyPost: `${API_BASE_URL}/post/single`
};

const timerDelay = 200;
const blurDislikes = 100;
const maxPostContentLength = 100000;
const maxAuthorName = 30;
const isLargeScreen =
    typeof innerWidth == "number"
        ? innerWidth >= 600 && innerHeight >= 600
        : true;

const scrollLap = 50;
const scrolledEnd = ele => {
    if (!ele) return false;
    return (
        ele.scrollTop + ele.clientHeight >= ele.scrollHeight - scrollLap ||
        ele.scrollHeight - scrollLap <= ele.clientHeight
    );
};

function formatTime(timestamp) {
    const date = new Date(parseInt(timestamp));
    const now = new Date();

    const diffSeconds = Math.floor((now - date) / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (date.toDateString() === now.toDateString()) {
        if (diffMinutes < 1) return "Now";
        if (diffMinutes < 60) return `${diffMinutes}min`;
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const period = hours < 12 ? "am" : "pm";
        const formattedHours = hours % 12 === 0 ? 12 : hours % 12;
        const formattedMinutes = minutes.toString().padStart(2, "0");
        return `${formattedHours}:${formattedMinutes}${period}`;
    }

    if (diffDays < 7) {
        const days = [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday"
        ];
        return days[date.getDay()];
    }

    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const period = hours < 12 ? "am" : "pm";
    const formattedHours = hours % 12 === 0 ? 12 : hours % 12;
    const formattedMinutes = minutes.toString().padStart(2, "0");
    return `${day}/${month}/${year} ${formattedHours}:${formattedMinutes}${period}`;
}

const currentBarContext = createContext();

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

.sp-app * { box-sizing: border-box; }

.sp-app {
    --bg: #080b12;
    --bg-2: #0f141f;
    --card: #131a28;
    --card-2: #182133;
    --border: rgba(255,255,255,0.09);
    --border-strong: rgba(255,255,255,0.16);
    --text: #e8ecf5;
    --text-dim: #9aa5bb;
    --text-faint: #6b7790;
    --accent: #6c8cff;
    --accent-2: #8b5cf6;
    --accent-soft: rgba(108,140,255,0.14);
    --like: #ff5c7a;
    --danger: #ef4444;
    --radius: 14px;
    --radius-sm: 10px;
    --shadow: 0 12px 32px -16px rgba(0,0,0,0.85);

    font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    background:
        radial-gradient(900px 500px at 12% -10%, rgba(108,140,255,0.16), transparent 60%),
        radial-gradient(800px 450px at 100% 0%, rgba(139,92,246,0.13), transparent 55%),
        var(--bg);
    color: var(--text);
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
}

.sp-shell {
    width: 100%;
    max-width: 1080px;
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 0 16px;
}

.sp-header {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 4px;
    border-bottom: 1px solid var(--border);
    background: linear-gradient(to bottom, rgba(8,11,18,0.96), rgba(8,11,18,0.72));
    backdrop-filter: blur(12px);
}

.sp-appName {
    font-weight: 800;
    font-size: 1.25rem;
    letter-spacing: 0.3px;
    background: linear-gradient(90deg, var(--accent), var(--accent-2));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}

.sp-navs { display: flex; gap: 8px; flex-wrap: wrap; }

.sp-nav {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-dim);
    padding: 8px 14px;
    border-radius: 999px;
    font-size: 0.82rem;
    font-weight: 600;
    letter-spacing: 0.2px;
    transition: all .18s ease;
    cursor: pointer;
}
.sp-nav:hover { color: var(--text); border-color: var(--border-strong); background: var(--bg-2); }
.sp-nav.active-nav {
    color: #fff;
    background: linear-gradient(135deg, var(--accent), var(--accent-2));
    border-color: transparent;
    box-shadow: 0 6px 18px -8px rgba(108,140,255,0.9);
}

.sp-main {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 14px 0 20px;
}

.sp-bar {
    flex: 1 1 auto;
    min-height: 0;
    flex-direction: column;
    align-items: center;
    gap: 12px;
}

.sp-title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--text);
    letter-spacing: 0.2px;
    padding: 0 4px;
    align-self: flex-start;
}

.sp-posts {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: 2px 4px 8px;
    scrollbar-width: thin;
    scrollbar-color: var(--border-strong) transparent;
}
.sp-posts::-webkit-scrollbar { width: 8px; }
.sp-posts::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; }

.sp-none {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 40px 16px;
    color: var(--text-dim);
    font-weight: 600;
    font-size: 0.9rem;
}

.sp-post {
    width: 100%;
    background: linear-gradient(180deg, var(--card), var(--bg-2));
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 16px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    gap: 10px;
    opacity: 0;
    position: relative;
    top: -40px;
    animation: spPostIn .35s ease forwards;
    transition: border-color .18s ease, transform .18s ease;
}
.sp-post:hover { border-color: var(--border-strong); transform: translateY(-1px); }
.sp-post.blured { filter: blur(10px); }

@keyframes spPostIn { to { top: 0; opacity: 1; } }

.sp-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sp-author { font-weight: 700; font-size: 0.92rem; color: var(--text); }
.sp-copy {
    border: none;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 0.72rem;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 999px;
    cursor: pointer;
    transition: background .18s ease;
}
.sp-copy:hover { background: rgba(108,140,255,0.26); }

.sp-post .image {
    display: block;
    width: 100%;
    max-height: 360px;
    object-fit: cover;
    border-radius: var(--radius-sm);
    background: var(--bg-2);
}
.sp-post .loading-image { opacity: .5; filter: blur(2px); }
.sp-post .error-image { opacity: .4; }

.sp-content {
    font-size: 0.92rem;
    line-height: 1.6;
    color: var(--text);
    white-space: pre-wrap;
    word-break: break-word;
    cursor: pointer;
    padding: 10px;
    border-radius: var(--radius-sm);
    background: rgba(0,0,0,0.22);
}

.sp-feet {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
}
.sp-date { font-size: 0.72rem; color: var(--text-faint); }
.sp-likes, .sp-dislikes {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-dim);
    font-size: 0.78rem;
    font-weight: 600;
    padding: 6px 12px;
    border-radius: 999px;
    cursor: pointer;
    transition: all .18s ease;
}
.sp-likes:hover { color: var(--like); border-color: rgba(255,92,122,0.5); background: rgba(255,92,122,0.1); }
.sp-dislikes:hover { color: var(--text); border-color: var(--border-strong); background: var(--bg-2); }

.sp-loading-btn {
    align-self: center;
    border: 1px solid var(--border-strong);
    background: var(--bg-2);
    color: var(--text);
    font-size: 0.82rem;
    font-weight: 600;
    padding: 10px 22px;
    border-radius: 999px;
    cursor: pointer;
    transition: all .18s ease;
}
.sp-loading-btn:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.sp-loading-btn.inactive { opacity: .55; pointer-events: none; }

.sp-composer-box {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: linear-gradient(180deg, var(--card), var(--bg-2));
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 18px;
    box-shadow: var(--shadow);
}

.sp-composer, .sp-authorInput {
    width: 100%;
    border: 1px solid var(--border);
    background: var(--card-2);
    color: var(--text);
    border-radius: var(--radius-sm);
    padding: 14px;
    font-size: 0.92rem;
    line-height: 1.6;
    font-family: inherit;
    outline: none;
    transition: border-color .18s ease, box-shadow .18s ease;
}
.sp-composer { min-height: 100px; resize: vertical; }
.sp-composer::placeholder, .sp-authorInput::placeholder { color: var(--text-faint); }
.sp-composer:focus, .sp-authorInput:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
}

.sp-counter {
    align-self: flex-end;
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--text-faint);
}
.sp-counter.counter-max { color: var(--danger); }

.sp-imagePicker {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 84px;
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-sm);
    background: var(--card-2);
    color: var(--text-dim);
    cursor: pointer;
    transition: all .18s ease;
    overflow: hidden;
}
.sp-imagePicker:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.sp-imagePicker .image { max-height: 200px; width: 100%; object-fit: cover; border-radius: var(--radius-sm); }
.sp-fileInput { display: none; }

.sp-postBtn {
    align-self: flex-end;
    border: none;
    background: linear-gradient(135deg, var(--accent), var(--accent-2));
    color: #fff;
    font-size: 0.88rem;
    font-weight: 700;
    padding: 12px 26px;
    border-radius: 999px;
    cursor: pointer;
    box-shadow: 0 8px 22px -10px rgba(108,140,255,0.9);
    transition: transform .18s ease, box-shadow .18s ease;
}
.sp-postBtn:hover { transform: translateY(-1px); box-shadow: 0 12px 28px -10px rgba(108,140,255,1); }
.sp-postBtn:active { transform: translateY(0); }

.sp-loadingBg {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: rgba(5,8,15,0.72);
    backdrop-filter: blur(6px);
}
.sp-loadingBg.hidden { display: none; }

.sp-spinner {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 3px solid var(--border-strong);
    border-top-color: var(--accent);
    animation: spSpin .8s linear infinite;
}
@keyframes spSpin { to { transform: rotate(360deg); } }

.sp-spinner-content { font-size: 0.82rem; font-weight: 600; color: var(--text); }

.clickable { cursor: pointer; }
.hidden { display: none; }

@media (max-width: 600px) {
    .sp-shell { padding: 0 12px; }
    .sp-header { flex-direction: column; align-items: flex-start; gap: 10px; padding: 12px 4px; }
    .sp-navs { width: 100%; }
    .sp-nav { flex: 1; text-align: center; padding: 8px 10px; font-size: 0.78rem; }
    .sp-post { padding: 14px; }
    .sp-feet { flex-direction: column; align-items: flex-start; gap: 8px; }
    .sp-likes, .sp-dislikes { flex: 1; text-align: center; }
    .sp-composer-box { padding: 14px; }
    .sp-postBtn { align-self: stretch; text-align: center; }
}
`;

const Bar = ({ Content, name }) => {
    const currentBar = useContext(currentBarContext);
    return (
        <div className="sp-bar" style={{ display: name === currentBar ? "flex" : "none" }}>
            {Content}
        </div>
    );
};

const Button = ({ name, click, content }) => {
    const currentBar = useContext(currentBarContext);
    const active = currentBar === name;
    return (
        <button
            className={active ? "sp-nav active-nav clickable" : "sp-nav clickable"}
            name={name}
            onClick={click}
        >
            {content ?? name}
        </button>
    );
};

const Image = ({ src }) => {
    const [loaded, setLoaded] = useState(false);
    const [imgSrc, setImgSrc] = useState(src);

    useEffect(() => {
        let interval;
        if (loaded === "error") {
            interval = setInterval(() => {
                setImgSrc(`${src}?t=${Date.now()}`);
            }, 300);
        }
        return () => clearInterval(interval);
    }, [loaded, src]);

    return (
        <img
            className={
                loaded === true
                    ? "image"
                    : loaded === "error"
                    ? "error-image image"
                    : "loading-image image"
            }
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded("error")}
            src={imgSrc}
            alt=""
        />
    );
};

const ImagePicker = ({ onSelect }) => {
    const [imageUrl, setImageUrl] = useState(null);
    const fileInput = useRef();

    const handleChange = e => {
        const file = e.target.files[0];
        if (file) {
            if (onSelect) onSelect(file);
            const url = URL.createObjectURL(file);
            setImageUrl(url);
            e.target.value = "";
        }
    };

    const selectFile = () => {
        if (fileInput.current) {
            setImageUrl(null);
            fileInput.current.click();
        }
    };

    return (
        <div className="sp-imagePicker clickable" onClick={selectFile}>
            <input
                ref={fileInput}
                type="file"
                className="sp-fileInput"
                accept="image/*"
                onChange={handleChange}
                hidden
            />
            {!imageUrl ? <span>Select Image 🖼️</span> : <Image src={imageUrl} />}
        </div>
    );
};

const Spinner = ({ content, loading = true }) => {
    return loading ? (
        <>
            <div className="sp-spinner"></div>
            {content && <span className="sp-spinner-content">{content}</span>}
        </>
    ) : null;
};

const shortenText = (text, length = 30) => {
    return {
        text: text.length >= length ? `${text.slice(0, length)} ...` : text,
        isShorten: text.length >= length
    };
};

const maxContentToShow = 300;

const Post = ({ post, setPosts }) => {
    const { author, _id, image, createdAt, likes, dislikes } = post;
    const [content, setcontent] = useState(shortenText(post.content, maxContentToShow));

    const toggleContent = () => {
        if (content.isShorten) {
            setcontent({ text: post.content, isShorten: false });
        } else {
            setcontent(shortenText(post.content, maxContentToShow));
        }
    };

    const [likeTimer, setLikeTimer] = useState(null);

    const likePost = positive => {
        clearTimeout(likeTimer);
        const timer = setTimeout(async () => {
            const { data } = await axios.post(
                `${endpoints.likePost}?positive=${positive}&_id=${_id}`
            );
            const { liked } = data;
            if (liked) {
                setPosts(posts =>
                    posts.map(p =>
                        p._id === _id
                            ? {
                                  ...p,
                                  likes: positive ? p.likes + 1 : p.likes,
                                  dislikes: !positive ? p.dislikes + 1 : p.dislikes
                              }
                            : p
                    )
                );
            }
        }, timerDelay);
        setLikeTimer(timer);
    };

    const copyPost = _id => {
        if (navigator.clipboard) {
            navigator.clipboard
                .writeText(`${endpoints.copyPost}?_id=${_id}&type=app`)
                .then(() => alert("post link copied to clipboard, share link to others"))
                .catch(() => alert("Failed to copy link"));
        }
    };

    return (
        <div className={dislikes >= blurDislikes ? "sp-post blured" : "sp-post"}>
            <div className="sp-head">
                <span className="sp-author">{author || "Anonymous"}</span>
                {navigator.clipboard && (
                    <button onClick={() => copyPost(_id)} className="sp-copy clickable" type="button">
                        copy 📍
                    </button>
                )}
            </div>

            {image && image !== "undefined" && <Image src={image} />}

            <div onClick={toggleContent} className="sp-content clickable">
                {content.text}
            </div>

            <div className="sp-feet">
                <span className="sp-date">{formatTime(createdAt)}</span>
                <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => likePost(true)} className="sp-likes clickable" type="button">
                        ♥️ {likes}
                    </button>
                    <button onClick={() => likePost(false)} className="sp-dislikes clickable" type="button">
                        👎 {dislikes}
                    </button>
                </div>
            </div>
        </div>
    );
};

const getAuthorName = () => {
    let authorName = localStorage.getItem("authorName");
    if (authorName) authorName = authorName.slice(0, maxAuthorName);
    return authorName || "";
};

const App = () => {
    const [currentBar, setCurrentBar] = useState("post");
    const [postContent, setPostContent] = useState("");
    const [postImage, setPostImage] = useState();
    const [authorName, setAuthorName] = useState(getAuthorName());
    const [posting, setPosting] = useState(false);
    const [posts, setPosts] = useState([]);
    const [loadedPost, setLoadedPost] = useState([]);

    const isMaxContentHitted = () => postContent.length >= maxPostContentLength;

    const postInput = useRef();
    useLayoutEffect(() => {
        const breaks = postContent.split("\n").length;
        if (postInput.current) {
            postInput.current.style.minHeight = breaks >= 3 ? "200px" : "100px";
        }
    }, [postContent]);

    const makePost = async () => {
        setPosting(true);
        const postData = {
            createdAt: Date.now(),
            content: postContent,
            author: authorName,
            image: postImage
        };

        const pData = new FormData();
        for (const k in postData) {
            pData.append(k, postData[k]);
        }

        try {
            const { data } = await axios.post(endpoints.makePost, pData);
            const { posted, post } = data;
            if (posted) {
                setPosts(posts => [...posts, post]);
                setLoadedPost(pts => [...pts, post._id]);
                setCurrentBar("post");
                setPostContent("");
                setAuthorName(getAuthorName());
            } else {
                alert(data.message);
            }
        } catch {
            alert("network error - posting failed");
        } finally {
            setPosting(false);
        }
    };

    const postLoadLimit = 20;
    const [loadingPost, setLoadingPost] = useState(false);
    const [fetchTimer, setFetchTimer] = useState(null);

    const fetchPost = async cb => {
        clearTimeout(fetchTimer);
        if (loadingPost) return;
        setLoadingPost(true);

        setFetchTimer(
            setTimeout(async () => {
                try {
                    const { data } = await axios.post(endpoints.loadPost, {
                        limit: postLoadLimit,
                        loadedPost
                    });

                    const { found } = data;
                    let fetchedPost = data.posts.filter(p => !loadedPost.includes(p._id));

                    if (found && fetchedPost.length) {
                        setPosts(pts => [...pts, ...fetchedPost]);
                        setLoadedPost(pts => [...pts, ...fetchedPost.map(p => p._id)]);
                        if (cb) cb();
                    } else if (posts.length === 0) {
                        setTimeout(fetchPost, timerDelay + 100);
                    }
                } catch (err) {
                    console.error("Error loading posts", err);
                    if (posts.length === 0) setTimeout(fetchPost, timerDelay);
                } finally {
                    setLoadingPost(false);
                }
            }, timerDelay)
        );
    };

    const postBar = useRef();

    useEffect(() => {
        localStorage.setItem("authorName", authorName);
    }, [authorName]);

    const [postScrolledEnd, setPostScrolledEnd] = useState(false);
    useEffect(() => {
        if (!postBar.current) return;
        const handler = () => setPostScrolledEnd(scrolledEnd(postBar.current));
        postBar.current.addEventListener("scroll", handler);
        return () => postBar.current?.removeEventListener("scroll", handler);
    }, []);

    useEffect(() => {
        fetchPost();
    }, []);

    return (
        <currentBarContext.Provider value={currentBar}>
            <style>{CSS}</style>
            <div className="sp-app">
                <div className="sp-shell">
                    <div className="sp-header">
                        <span className="sp-appName">{appName}</span>
                        <div className="sp-navs">
                            <Button name="post" click={() => setCurrentBar("post")} />
                            <Button name="composer" click={() => setCurrentBar("composer")} />
                            <Button
                                name="Go Home"
                                click={() => {
                                    location.href = endpoints.homePage;
                                }}
                            />
                        </div>
                    </div>

                    <div className="sp-main">
                        <Bar
                            name="post"
                            Content={
                                <>
                                    <h3 className="sp-title">Post</h3>
                                    <div className="sp-posts" ref={postBar}>
                                        {posts.length ? (
                                            posts.map((p, i) => (
                                                <Post key={p._id || i} post={p} setPosts={setPosts} />
                                            ))
                                        ) : (
                                            <div className="sp-none">
                                                Wait While Post Load ⛔ <Spinner loading />
                                            </div>
                                        )}
                                    </div>

                                    {postScrolledEnd || isLargeScreen ? (
                                        <button
                                            onClick={() => fetchPost()}
                                            className={
                                                !loadingPost
                                                    ? "sp-loading-btn clickable"
                                                    : "sp-loading-btn inactive"
                                            }
                                        >
                                            {!loadingPost ? "Load More" : "Loading More..."}
                                        </button>
                                    ) : null}
                                </>
                            }
                        />

                        <Bar
                            name="composer"
                            Content={
                                <>
                                    <h3 className="sp-title">Post Something To The world ...</h3>
                                    <div className="sp-composer-box">
                                        <textarea
                                            ref={postInput}
                                            value={postContent}
                                            onChange={e => {
                                                const val = e.target.value;
                                                if (val.length <= maxPostContentLength) {
                                                    setPostContent(val);
                                                }
                                            }}
                                            maxLength={maxPostContentLength + 1}
                                            placeholder="Enter Your Message"
                                            className="sp-composer"
                                        ></textarea>

                                        <span
                                            className={
                                                isMaxContentHitted()
                                                    ? "sp-counter counter-max"
                                                    : "sp-counter"
                                            }
                                        >
                                            {isMaxContentHitted()
                                                ? `Max: ${maxPostContentLength}`
                                                : `Remain ${maxPostContentLength - postContent.length}`}
                                        </span>

                                        <ImagePicker onSelect={fl => setPostImage(fl)} />

                                        <input
                                            value={authorName}
                                            onChange={e => {
                                                const v = e.target.value;
                                                if (v.length <= maxAuthorName) {
                                                    setAuthorName(v);
                                                }
                                            }}
                                            type="text"
                                            className="sp-authorInput"
                                            placeholder="Enter Author Name, optional..."
                                        />

                                        {postContent.length < maxPostContentLength &&
                                        authorName.length < maxAuthorName &&
                                        !posting ? (
                                            <button
                                                className={
                                                    postContent !== "" && authorName !== ""
                                                        ? "sp-postBtn clickable"
                                                        : "hidden"
                                                }
                                                onClick={makePost}
                                            >
                                                Make Post
                                            </button>
                                        ) : null}
                                    </div>

                                    <div className={posting ? "sp-loadingBg" : "sp-loadingBg hidden"}>
                                        <Spinner content="Making Post 📬" />
                                    </div>
                                </>
                            }
                        />
                    </div>
                </div>
            </div>
        </currentBarContext.Provider>
    );
};

export default App;
