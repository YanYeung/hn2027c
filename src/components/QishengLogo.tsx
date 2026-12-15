import qishengLogoImg from '../assets/images/qisheng_logo.jpg';

interface QishengLogoProps {
  className?: string;
}

/**
 * 安徽祺胜（ANHUIQISHENG）品牌标识
 * 原图为白底 JPG，使用 mix-blend-multiply 让白色底在浅色背景上自然融合。
 */
export function QishengLogo({
  className = 'h-10 w-auto',
}: QishengLogoProps) {
  return (
    <img
      src={qishengLogoImg}
      alt="安徽祺胜 ANHUIQISHENG"
      className={`${className} mix-blend-multiply`}
    />
  );
}
