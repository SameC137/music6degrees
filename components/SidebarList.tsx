import { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Recording, Release } from '@/lib/types';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Item, ItemContent, ItemTitle, ItemDescription } from '@/components/ui/item'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';

const formatRecordingLength = (length?: number) => {
    if (!length || length <= 0) return '—';
    const totalSeconds = Math.round(length / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

type SongLinkPlatformKey = 'spotify' | 'appleMusic' | 'youtubeMusic' | 'tidal'

type SongLinkPlatforms = {
    [key in SongLinkPlatformKey]?: {
        url: string
    }
}

interface SongLinkResponse {
    linksByPlatform?: SongLinkPlatforms
}

const getPrimaryIsrc = (recording: Recording): string | undefined => {
    const first = recording.isrcs?.[0]
    return first?.isrc
}

const RELEASE_STATUS_MAP: Record<number, { label: string; description: string }> = {
    1: {
        label: 'Official',
        description: 'Any release officially sanctioned by the artist and/or their record company. Most releases will fit into this category.',
    },
    2: {
        label: 'Promotion',
        description: 'A give-away release or a release intended to promote an upcoming official release (e.g. pre-release versions, releases included with a magazine, versions supplied to radio DJs for air-play).',
    },
    3: {
        label: 'Bootleg',
        description: 'An unofficial/underground release that was not sanctioned by the artist and/or the record company. This includes unofficial live recordings and pirated releases.',
    },
    4: {
        label: 'Pseudo-release',
        description: 'An alternate version of a release where the titles have been changed. These don\'t correspond to any real release and should be linked to the original release using the transl(iter)ation relationship.',
    },
    5: {
        label: 'Withdrawn',
        description: 'An official release that was actively withdrawn from circulation by the artist and/or their record company after being released, whether to replace it with a new version or to retire it altogether. This does not include releases that have reached the end of their “natural” life cycle, such as being sold out and out of print.',
    },
    6: {
        label: 'Expunged',
        description: 'A previously official release that was actively expunged from an artist or records company’s discography. This should not be used in cases where the release was just withdrawn, there needs to be known artist or label intent to disown the release and no longer consider it part of their discography. If it is unclear, use Withdrawn.',
    },
    7: {
        label: 'Cancelled',
        description: 'A planned official release that was cancelled before being released, but for which enough info is known to still confidently list it (e.g. it was available for preorder).',
    },
};

const ReleaseStatusCell: React.FC<{ status?: number | null }> = ({ status }) => {
    if (!status || !RELEASE_STATUS_MAP[status]) {
        return <span className="text-slate-500">—</span>;
    }

    const { label, description } = RELEASE_STATUS_MAP[status];

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span className="cursor-help rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-indigo-200">
                    {label}
                </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
                <p>{description}</p>
            </TooltipContent>
        </Tooltip>
    );
};

const StreamingLinksCell: React.FC<{ recording: Recording }> = ({ recording }) => {
    const isrc = getPrimaryIsrc(recording);
    const [links, setLinks] = useState<SongLinkPlatforms | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!isrc) return;

        let cancelled = false;
        const fetchLinks = async () => {
            try {
                setLoading(true);
                setError(false);
                const res = await fetch(
                    `https://api.song.link/v1-alpha.1/links?platform=isrc&type=song&id=${encodeURIComponent(
                        isrc
                    )}`
                );
                if (!res.ok) return;
                const json = (await res.json()) as SongLinkResponse;
                if (cancelled) return;
                setLinks(json.linksByPlatform ?? null);
            } catch {
                if (!cancelled) setError(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchLinks();

        return () => {
            cancelled = true;
        };
    }, [isrc]);

    if (!isrc) {
        return <span className="text-slate-500">—</span>;
    }

    if (loading && !links) {
        return <span className="text-slate-500">Loading…</span>;
    }

    if (error) {
        return <span className="text-red-400 text-[11px]">Error</span>;
    }

    if (!links) {
        return <span className="text-slate-500">—</span>;
    }

    const order: SongLinkPlatformKey[] = ['spotify', 'appleMusic', 'youtubeMusic', 'tidal'];
    const labelMap: Record<SongLinkPlatformKey, string> = {
        spotify: 'Spotify',
        appleMusic: 'Apple',
        youtubeMusic: 'YT Music',
        tidal: 'Tidal',
    };

    return (
        <div className="flex flex-wrap gap-1">
            {order.map((key) => {
                const entry = links[key];
                if (!entry?.url) return null;
                return (
                    <a
                        key={key}
                        href={entry.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-indigo-200 hover:bg-slate-700 hover:text-indigo-50"
                    >
                        {labelMap[key]}
                    </a>
                );
            })}
        </div>
    );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
export default function SidebarList({ nodes, links, releases, recordings, chartRef, onFocusNode , toggleOpen}: {
    nodes: any[],
    links: any[],
    releases: Release[],
    recordings: Recording[],
    chartRef?: React.RefObject<InstanceType<typeof ReactECharts> | null>,
    onFocusNode?: (id: string) => void,
    toggleOpen?:(open:boolean)=>void
}) {

    const focusNode = (id: string) => {
        if (onFocusNode) {
            toggleOpen?.(false)
            onFocusNode(id);
            return;
        }
        if (chartRef?.current) {
            chartRef.current.getEchartsInstance().dispatchAction({
                type: 'highlight',
                seriesIndex: 0,
                dataIndex: nodes.findIndex(n => n.id === id)
            });
        }
    };

    const hasAnyData =
        nodes.length > 0 ||
        recordings.length > 0 ||
        releases.length > 0;

    if (!hasAnyData) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 py-8 text-center text-xs text-slate-500">
                <div className="h-10 w-10 rounded-full border border-dashed border-slate-700 bg-slate-900/40" />
                <p className="font-medium text-slate-300">No connections yet</p>
                <p className="max-w-xs text-slate-500">
                    Run a search and select <span className="font-semibold">Visualize</span> to see artists,
                    recordings, and releases here.
                </p>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <Collapsible defaultOpen>
                <div className="flex items-center justify-between px-1">
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-1 py-1 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800/60">
                        <span>Artists </span>
                    </CollapsibleTrigger>
                </div>
                <CollapsibleContent className="mt-1">
                    <ScrollArea className="h-[max(277px,30vh)] w-full rounded-md border border-slate-800 bg-slate-900/40 p-2">
                        <ScrollBar orientation="horizontal" />
                        {nodes.map((node) => (
                            <Item
                                key={node.id}
                                onClick={() => focusNode(node.id)}
                                className='cursor-pointer'
                            >
                                <ItemContent>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <ItemTitle
                                                className='max-w-[11rem] truncate text-white'
                                                title={node.name}
                                            >
                                                {node.name}
                                            </ItemTitle>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>Tap to focus this artist in the graph.</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </ItemContent>
                            </Item>
                        ))}
                    </ScrollArea>
                </CollapsibleContent>
            </Collapsible>
            {recordings.length > 0 ? (
                <Collapsible defaultOpen>
                    <div className="flex items-center justify-between px-1">
                        <CollapsibleTrigger className="flex w-full text-[#6366f1] items-center justify-between rounded-md px-1 py-1 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800/60">
                            <span>Recordings</span>
                        </CollapsibleTrigger>
                    </div>
                    <CollapsibleContent className="mt-1">
                        <ScrollArea className="h-[max(277px,40vh)] w-full rounded-md border border-slate-800 bg-slate-900/40 p-1">
                            <ScrollBar orientation="horizontal" />
                            <Table className="text-xs">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="text-slate-300">Title</TableHead>
                                        <TableHead className="text-slate-300">Credit</TableHead>
                                        <TableHead className="text-slate-300">Length</TableHead>
                                        <TableHead className="text-slate-300">Listen</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {recordings.map((recording) => (
                                        <TableRow key={recording.id} className="hover:bg-slate-800/70">
                                            <TableCell
                                                className="max-w-[11rem] py-1.5"
                                            >
                                                <div className="truncate text-slate-50" title={recording.name}>
                                                    {recording.name}
                                                </div>
                                                {recording.comment && (
                                                    <div
                                                        className="truncate text-[10px] text-slate-400 font-normal"
                                                        title={recording.comment}
                                                    >
                                                        {recording.comment}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell
                                                className="max-w-[9rem] truncate text-slate-300"
                                                title={recording.credit_details?.name}
                                            >
                                                {recording.credit_details?.name ?? '—'}
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap text-slate-300">
                                                {formatRecordingLength(recording.length)}
                                            </TableCell>
                                            {/* <TableCell
                                            className="max-w-[220px] truncate text-slate-300"
                                            title={recording.comment}
                                        >
                                            {recording.comment}
                                        </TableCell> */}
                                            <TableCell className="text-slate-200">
                                                <StreamingLinksCell recording={recording} />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table> </ScrollArea>
                    </CollapsibleContent>
                </Collapsible>) : (<div className='flex w-full h-full justify-center align-center py-4'><div className='text-center text-white '>No Recordings found</div></div>)}


            {releases.length > 0 ? (<Collapsible defaultOpen>
                <div className="flex items-center justify-between px-1">
                    <CollapsibleTrigger className="flex text-[#FF00FF] w-full items-center justify-between rounded-md px-1 py-1 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800/60">
                        <span>Releases</span>
                    </CollapsibleTrigger>
                </div>
                <CollapsibleContent className="mt-1">
                    <ScrollArea className="h-[max(277px,30vh)] w-full rounded-md border border-slate-800 bg-slate-900/40 p-1">
                        <ScrollBar orientation="horizontal" />
                        <Table className="text-xs">
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="text-slate-300">Title</TableHead>
                                    <TableHead className="text-slate-300">Credit</TableHead>
                                    <TableHead className="text-slate-300">Status</TableHead>
                                    <TableHead className="text-slate-300">Comment</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {releases.map((release) => (
                                    <TableRow key={release.id} className="hover:bg-slate-800/70">
                                        <TableCell
                                            className="max-w-[11rem] truncate text-slate-50"
                                            title={release.name}
                                        >
                                            {release.name}
                                        </TableCell>
                                        <TableCell
                                            className="max-w-[9rem] truncate text-slate-300"
                                            title={release.credit_details?.name}
                                        >
                                            {release.credit_details?.name ?? '—'}
                                        </TableCell>
                                        <TableCell className="text-slate-200">
                                            <ReleaseStatusCell status={release.status} />
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap text-slate-300">
                                            {release.comment ?? '—'}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                </CollapsibleContent>
            </Collapsible>) : (<div className='flex w-full h-full justify-center align-center  py-4'><div className='text-center text-white '>No Releases found</div></div>)}

        </div>
    );
}