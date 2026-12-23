import IntlObject from '@/components/common/IntlObject';
import SansuLandscape from '@/components/SansuLandscape';

export default function Traditional() {
    return (
        <section id="traditional">
            {/* 섹션 직속에 둔다 — .traditional-container 안에 두면 그 컨테이너가 만드는
                스태킹 컨텍스트에 블렌드가 갇혀 흰 바탕이 그대로 남는다. */}
            <SansuLandscape />

            <div className="traditional-container">
                {/* Vertical Text */}
                <div className="traditional-vertical-text">
                    <IntlObject keycode="traditional.vertical.text" />
                </div>
            </div>
        </section>
    );
}
