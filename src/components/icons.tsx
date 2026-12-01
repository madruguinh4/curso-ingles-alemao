import type { Icon, IconProps, IconWeight } from '@phosphor-icons/react'
import {
  ArrowLeftIcon, ArrowRightIcon, ArrowsClockwiseIcon, ArrowUUpLeftIcon, BellRingingIcon, BellSlashIcon, BookOpenTextIcon, BooksIcon,
  CalendarDotsIcon, CaretDownIcon, CaretRightIcon, ChartBarIcon, ChatCircleDotsIcon, CheckCircleIcon, CheckIcon, CircleIcon, ClipboardTextIcon,
  DotsThreeIcon, DownloadSimpleIcon, EarIcon, EyeIcon, EyeSlashIcon, FastForwardIcon, FlameIcon, GearSixIcon, HeadphonesIcon,
  HouseIcon, InfoIcon, MagnifyingGlassIcon, MapTrifoldIcon, MedalIcon, MicrophoneIcon, PencilLineIcon, PlayIcon, PlusIcon,
  RadioButtonIcon, SkipForwardIcon, SparkleIcon, SpeakerHighIcon, StopIcon, TranslateIcon, TrafficConeIcon, UploadSimpleIcon, WarningIcon, XCircleIcon,
} from '@phosphor-icons/react'

// Um só lugar para os ícones (Phosphor, MIT): desenho cheio para objetos, traço forte para setas e sinais.

const icon = (I: Icon, weight: IconWeight) => (p: Omit<IconProps, 'weight'> & { strokeWidth?: number }) => {
  const { strokeWidth: _, ...rest } = p
  return <I {...rest} weight={weight} aria-hidden={p['aria-label'] ? undefined : true} />
}

export const ArrowLeft = icon(ArrowLeftIcon, 'bold')
export const ArrowRight = icon(ArrowRightIcon, 'bold')
export const RefreshCw = icon(ArrowsClockwiseIcon, 'bold')
export const Undo2 = icon(ArrowUUpLeftIcon, 'bold')
export const ChevronRight = icon(CaretRightIcon, 'bold')
export const ChevronDown = icon(CaretDownIcon, 'bold')
export const Check = icon(CheckIcon, 'bold')
export const Circle = icon(CircleIcon, 'bold')
export const MoreHorizontal = icon(DotsThreeIcon, 'bold')
export const Plus = icon(PlusIcon, 'bold')
export const Search = icon(MagnifyingGlassIcon, 'bold')
export const Languages = icon(TranslateIcon, 'bold')
export const Download = icon(DownloadSimpleIcon, 'bold')
export const Upload = icon(UploadSimpleIcon, 'bold')
export const BellRing = icon(BellRingingIcon, 'fill')
export const BellOff = icon(BellSlashIcon, 'fill')
export const BookOpenText = icon(BookOpenTextIcon, 'fill')
export const Library = icon(BooksIcon, 'fill')
export const CalendarDays = icon(CalendarDotsIcon, 'fill')
export const CalendarRange = CalendarDays
export const BarChart3 = icon(ChartBarIcon, 'fill')
export const MessageCircle = icon(ChatCircleDotsIcon, 'fill')
export const CheckCircle2 = icon(CheckCircleIcon, 'fill')
export const ClipboardCheck = icon(ClipboardTextIcon, 'fill')
export const Ear = icon(EarIcon, 'fill')
export const Eye = icon(EyeIcon, 'fill')
export const EyeOff = icon(EyeSlashIcon, 'fill')
export const FastForward = icon(FastForwardIcon, 'fill')
export const Flame = icon(FlameIcon, 'fill')
export const Settings = icon(GearSixIcon, 'fill')
export const Headphones = icon(HeadphonesIcon, 'fill')
export const Home = icon(HouseIcon, 'fill')
export const Info = icon(InfoIcon, 'fill')
export const Map = icon(MapTrifoldIcon, 'fill')
export const Award = icon(MedalIcon, 'fill')
export const Mic = icon(MicrophoneIcon, 'fill')
export const PencilLine = icon(PencilLineIcon, 'fill')
export const Play = icon(PlayIcon, 'fill')
export const CircleDot = icon(RadioButtonIcon, 'fill')
export const SkipForward = icon(SkipForwardIcon, 'fill')
export const Sparkles = icon(SparkleIcon, 'fill')
export const Volume2 = icon(SpeakerHighIcon, 'fill')
export const Square = icon(StopIcon, 'fill')
export const Construction = icon(TrafficConeIcon, 'fill')
export const AlertTriangle = icon(WarningIcon, 'fill')
export const XCircle = icon(XCircleIcon, 'fill')

/** Phosphor não tem tartaruga: desenho próprio. */
export const Turtle = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
    <path d="M28 160 C28 100 64 64 108 64 C152 64 184 100 184 152 L184 160 Z M190 112 C196 92 232 88 240 116 C246 140 226 156 198 156 C198 140 196 126 190 112 Z M48 172 H84 L76 204 H52 Z M132 172 H168 L172 204 H148 Z" />
  </svg>
)
